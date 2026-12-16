import { NextResponse } from 'next/server';
import {
  getAllCatalogueData,
  getJournalPosts,
  getSiteSettings,
  getWorkshopsData,
} from '@/lib/firebase/repository';
import { callGrokChat, extractJsonFromAiText } from '@/lib/ai/grok';
import { buildStudioKnowledgeIndex, retrieveRelevantChunks } from '@/lib/ai/rag';
import type { ArtworkRecord, ThemeRecord } from '@/types/rca';

interface RecommendationItem {
  slug: string;
  name: string;
  subtitle: string;
  priceLabel: string;
  href: string;
  orderHref: string;
}

interface ConciergeResponsePayload {
  reply: string;
  recommendations: RecommendationItem[];
  suggestedPrompts: string[];
  mode: 'grok' | 'api_error';
  providerNote?: string;
  apiError?: string;
}

function formatArtworkRec(art: ArtworkRecord, theme?: ThemeRecord): RecommendationItem {
  const isSoon = art.status === 'coming_soon';
  const minPrice = art.variants
    .map((v) => v.priceInr)
    .filter((p): p is number => typeof p === 'number' && p > 0)
    .sort((a, b) => a - b)[0];

  return {
    slug: art.slug,
    name: art.name,
    subtitle: theme?.name || art.placements[0]?.replace(/-/g, ' ') || 'Collection Piece',
    priceLabel: isSoon
      ? 'Coming Soon'
      : art.showPrice && minPrice
      ? `From ₹${minPrice.toLocaleString('en-IN')}`
      : 'Price on Enquiry',
    href: isSoon ? `/coming-soon/${art.themeSlug || art.slug}` : `/artworks/${art.slug}`,
    orderHref: `/order-request?artwork=${encodeURIComponent(art.slug)}&type=${
      art.defaultAction === 'consultation' ? 'consultation' : 'order_request'
    }`,
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      messages?: { role: 'user' | 'assistant'; content: string }[];
    };
    const history = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
    const lastUserMsg = [...history].reverse().find((m) => m.role === 'user')?.content?.trim() || '';

    if (!lastUserMsg) {
      return NextResponse.json({ error: 'Please enter a message.' }, { status: 400 });
    }

    const [{ groups, themes, artworks, customCategories }, workshops, journal, settings] =
      await Promise.all([
        getAllCatalogueData(false),
        getWorkshopsData(false),
        getJournalPosts(false),
        getSiteSettings(),
      ]);

    const themeMap = new Map(themes.map((t) => [t.id, t]));
    const knowledgeChunks = buildStudioKnowledgeIndex({
      groups,
      themes,
      artworks,
      customCategories,
      workshops,
      journal,
      settings,
    });

    const recentUserContext = history
      .filter((m) => m.role === 'user')
      .slice(-2)
      .map((m) => m.content)
      .join(' ');

    const { chunks: retrievedChunks, matchedArtworkSlugs } = retrieveRelevantChunks(
      recentUserContext || lastUserMsg,
      knowledgeChunks,
      8
    );

    const ragContext = retrievedChunks
      .map(
        (c, i) =>
          `[${i + 1}] (${c.sourceType.toUpperCase()}) ${c.title}${c.url ? ` [${c.url}]` : ''}\n${c.content}`
      )
      .join('\n\n');

    const systemPrompt = `You are the Art Concierge for "${settings.brandName}" (${settings.brandTagline}).
Answer the user's question directly and conversationally using the knowledge base below.
If the user writes in Hinglish or Hindi, respond clearly in friendly Hinglish or English.
Contact: WhatsApp ${settings.contact.whatsappDisplay}, Email ${settings.contact.email}. Dimensions are in INCHES ONLY.

Respond in JSON:
{
  "reply": "Direct, helpful answer to the user's question.",
  "recommendedSlugs": ["up to 3 matching artwork slugs if relevant, else []"],
  "suggestedPrompts": ["3 short follow-up questions"]
}

KNOWLEDGE BASE:
${ragContext}`;

    // Send request DIRECTLY to external AI API so the caller gets the real API response/status
    const aiResult = await callGrokChat({
      messages: [
        { role: 'system', content: systemPrompt },
        ...history.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature: 0.45,
      maxTokens: 900,
      jsonMode: true,
    });

    if (!aiResult.ok) {
      return NextResponse.json({
        reply: `Direct AI API Error (${aiResult.provider} · ${aiResult.model}): ${aiResult.error || 'No response from AI API.'}`,
        recommendations: [],
        suggestedPrompts: [],
        mode: 'api_error',
        providerNote: `API Error · ${aiResult.provider}`,
        apiError: aiResult.error,
      } satisfies ConciergeResponsePayload);
    }

    const parsed = extractJsonFromAiText<{
      reply?: string;
      recommendedSlugs?: string[];
      suggestedPrompts?: string[];
    }>(aiResult.content);

    const replyText = parsed?.reply?.trim() || aiResult.content.trim();
    const slugs =
      parsed?.recommendedSlugs && parsed.recommendedSlugs.length > 0
        ? parsed.recommendedSlugs
        : matchedArtworkSlugs;

    const recs = slugs
      .map((slug) => artworks.find((a) => a.slug === slug))
      .filter((a): a is ArtworkRecord => Boolean(a))
      .slice(0, 3)
      .map((a) => formatArtworkRec(a, themeMap.get(a.themeId)));

    return NextResponse.json({
      reply: replyText,
      recommendations: recs,
      suggestedPrompts:
        Array.isArray(parsed?.suggestedPrompts) && parsed.suggestedPrompts.length > 0
          ? parsed.suggestedPrompts.slice(0, 3)
          : ['What sizes & prices are available?', 'How do custom orders work?', 'Upcoming workshops'],
      mode: 'grok',
      providerNote: `${aiResult.provider} · ${aiResult.model}`,
    } satisfies ConciergeResponsePayload);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to reach AI API.' },
      { status: 500 }
    );
  }
}
