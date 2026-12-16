import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import { callGrokChat, extractJsonFromAiText, getAiIntegrationStatus } from '@/lib/ai/grok';
import {
  getAllCatalogueData,
  getSiteSettings,
  saveArtwork,
  saveJournalPost,
  saveSiteSettings,
  saveTheme,
  saveWorkshopEvent,
} from '@/lib/firebase/repository';
import type {
  ArtworkRecord,
  CustomFormField,
  GroupRecord,
  JournalPostRecord,
  SiteSettingsHome,
  ThemeRecord,
  WorkshopEventRecord,
} from '@/types/rca';

export type AdminAiEntityType =
  | 'artwork'
  | 'theme'
  | 'workshop'
  | 'journal'
  | 'form_field'
  | 'site_settings'
  | 'email_draft';

export interface AdminAiPlan {
  entityType: AdminAiEntityType;
  summary: string;
  data: Record<string, unknown>;
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64) || `item-${Date.now()}`;
}

function extractInrNumber(text: string, fallback: number): number {
  const m = text.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i);
  if (m?.[1]) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) return val;
  }
  return fallback;
}

function buildFallbackStudioPlan(
  prompt: string,
  hint: string,
  groups: GroupRecord[],
  themes: ThemeRecord[],
  settings: SiteSettingsHome
): AdminAiPlan {
  const q = prompt.toLowerCase();
  const cleanTitle = prompt.replace(/^(create|add|make|write|draft|update|schedule)\s+(a|an|the|new)?\s*/i, '').trim();
  const shortTitle = cleanTitle.split(/[,.;\n]/)[0].slice(0, 56) || 'Studio Creation';

  const resolvedType: AdminAiEntityType =
    hint !== 'auto'
      ? (hint as AdminAiEntityType)
      : q.includes('workshop') || q.includes('class') || q.includes('session')
      ? 'workshop'
      : q.includes('journal') || q.includes('essay') || q.includes('article') || q.includes('blog')
      ? 'journal'
      : q.includes('theme') || q.includes('collection')
      ? 'theme'
      : q.includes('field') || q.includes('form')
      ? 'form_field'
      : q.includes('email') || q.includes('newsletter')
      ? 'email_draft'
      : q.includes('hero') || q.includes('headline') || q.includes('banner') || q.includes('announcement')
      ? 'site_settings'
      : 'artwork';

  const ts = Date.now();

  if (resolvedType === 'workshop') {
    const cityMatch = prompt.match(/\bin\s+([A-Z][a-zA-Z]+)/);
    const city = cityMatch?.[1] || 'Bengaluru';
    const feeInr = extractInrNumber(prompt, 4500);
    const type = q.includes('online') ? 'online' : q.includes('private') ? 'private' : 'offline';
    const futureDate = new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10);
    const ev: WorkshopEventRecord = {
      id: `ws_${ts}`,
      title: shortTitle.length > 4 ? shortTitle : `Resin Atelier Cohort — ${city}`,
      type,
      theme: 'Layered Resin & Botanicals',
      date: futureDate,
      startTime: '11:00',
      endTime: '14:30',
      feeInr,
      description: `An intimate studio workshop exploring layered resin casting, metallic veining, and surface curing. Guided hands-on by ${settings.brandName}.`,
      city,
      venue: type === 'online' ? 'Live Interactive Studio Stream' : `${city} Design Atelier`,
      status: 'live',
      seatsNote: 'Limited to 10 participants · All studio materials included',
    };
    return {
      entityType: 'workshop',
      summary: `Created ${ev.type} workshop "${ev.title}" in ${ev.city} on ${ev.date} (₹${feeInr.toLocaleString('en-IN')}).`,
      data: ev as unknown as Record<string, unknown>,
    };
  }

  if (resolvedType === 'journal') {
    const title = shortTitle.length > 5 ? shortTitle : 'Light, Resin & Quiet Architecture';
    const slug = `${slugify(title)}-${String(ts).slice(-4)}`;
    const post: JournalPostRecord = {
      id: `j_${ts}`,
      slug,
      title,
      excerpt: `Reflections on ${title.toLowerCase()}—exploring translucent pigments, mineral texture, and calm spatial harmony.`,
      body: `${title} begins in stillness. Every resin pour is calibrated to hold depth, ambient reflection, and organic movement.\n\nWhether paired with warm 2700K architectural spotlights or soft morning daylight, mixed-media surfaces shift gently across the hours—inviting collectors to experience art not as an object on a wall, but as quiet atmosphere.\n\nEvery commissioned piece is handcrafted to order in inches to suit the scale and serenity of your space.`,
      coverImage: '/images/gallery-lotus.svg',
      coverAlt: title,
      media: [],
      category: 'Material & Care',
      publishedAt: new Date().toISOString().slice(0, 10),
      author: 'Richa Chandrawanshi',
      status: 'live',
      seo: { title, description: `Essay on ${title} by ${settings.brandName}.` },
    };
    return {
      entityType: 'journal',
      summary: `Drafted & prepared journal essay "${post.title}" (/journal/${post.slug}).`,
      data: post as unknown as Record<string, unknown>,
    };
  }

  if (resolvedType === 'theme') {
    const group = groups[0] || { id: 'artworks', slug: 'artworks' };
    const name = shortTitle.length > 3 ? shortTitle : 'Celestial Mineral';
    const slug = `${slugify(name)}-${String(ts).slice(-4)}`;
    const theme: ThemeRecord = {
      id: `theme_${ts}`,
      groupId: group.id,
      groupSlug: group.slug,
      slug,
      name,
      subtitle: 'Limited Atelier Study',
      description: `A curated study in ${name.toLowerCase()} combining layered resin translucency, restrained gold leaf, and tactile mineral reliefs.`,
      coverImage: '/images/gallery-texture.svg',
      order: themes.length + 1,
      status: 'live',
      launch: {
        launchAt: null,
        countdown: false,
        teaserMedia: ['/images/gallery-texture.svg'],
        teaserCopy: 'New studio edition.',
        ribbon: 'New Series',
        homeFeature: false,
        notifyOptIn: true,
        autoPublish: false,
      },
    };
    return {
      entityType: 'theme',
      summary: `Created collection theme "${theme.name}" under ${group.slug}.`,
      data: theme as unknown as Record<string, unknown>,
    };
  }

  if (resolvedType === 'form_field') {
    const label = shortTitle.length > 2 ? shortTitle : 'Wall Lighting Condition';
    const field: CustomFormField = {
      id: `cf_${ts}`,
      label,
      type: q.includes('dropdown') || q.includes('select') ? 'select' : q.includes('long') ? 'textarea' : 'text',
      placeholder: `Specify ${label.toLowerCase()}...`,
      options: q.includes('dropdown') || q.includes('select') ? ['Warm 2700K', 'Daylight', 'Mixed Ambient'] : undefined,
      required: q.includes('required'),
      active: true,
      order: (settings.customFormFields?.length || 0) + 1,
    };
    return {
      entityType: 'form_field',
      summary: `Added custom order-request field "${field.label}" (${field.type}).`,
      data: field as unknown as Record<string, unknown>,
    };
  }

  if (resolvedType === 'email_draft') {
    return {
      entityType: 'email_draft',
      summary: `Composed studio collector email "${shortTitle}".`,
      data: {
        subject: `${settings.brandName} · ${shortTitle}`,
        message: `Dear Collector,\n\nWe are delighted to share an intimate studio update regarding ${shortTitle}.\n\nEach piece at ${settings.brandName} is handcrafted to order in calibrated resin and mixed media. Reply to this note or connect with us on WhatsApp to reserve a private viewing or bespoke commission consultation.\n\nWarm regards,\n${settings.brandName}`,
      },
    };
  }

  if (resolvedType === 'site_settings') {
    const patch: Partial<SiteSettingsHome> = {};
    if (q.includes('ribbon') || q.includes('announcement')) {
      patch.announcementBarText = cleanTitle;
    } else if (q.includes('quote') || q.includes('ethos')) {
      patch.ethosQuote = cleanTitle;
    } else {
      patch.heroHeadline = shortTitle;
    }
    return {
      entityType: 'site_settings',
      summary: `Updated studio site settings (${Object.keys(patch).join(', ')}).`,
      data: patch as Record<string, unknown>,
    };
  }

  // Default: Artwork
  const isLighting = q.includes('lamp') || q.includes('light') || q.includes('luminaire');
  const isMirror = q.includes('mirror');
  const isTable = q.includes('table') || q.includes('console') || q.includes('functional');
  const targetGroupSlug = isLighting
    ? 'artistic-lighting'
    : isMirror
    ? 'artistic-mirrors'
    : isTable
    ? 'functional-art'
    : 'artworks';
  const targetTheme = themes.find((t) => t.groupSlug === targetGroupSlug) || themes[0];
  const priceInr = extractInrNumber(prompt, 32000);
  const id = `art_${ts}`;
  const slug = `${slugify(shortTitle)}-${String(ts).slice(-4)}`;
  const sizeMatch = prompt.match(/(\d+\s*[x×]\s*\d+\s*(?:in|inch|inches)?)/i);
  const sizeInches = sizeMatch?.[1] ? sizeMatch[1].replace(/inches?/i, 'in').trim() : '24 x 36 in';

  const artwork: ArtworkRecord = {
    id,
    slug,
    name: shortTitle.length > 2 ? shortTitle : 'Serene Gold Horizon',
    primaryGroupId: targetGroupSlug,
    placements: [targetGroupSlug],
    themeId: targetTheme?.id || 'lotus-pond',
    themeSlug: targetTheme?.slug || 'lotus-pond',
    variationLabel: 'Atelier Original Edition',
    shortDescription: `Handcrafted resin and mixed-media ${targetGroupSlug.replace(/-/g, ' ')} piece featuring translucent mineral layers and restrained gold accents.`,
    essay: `Conceived in the ${settings.brandName} studio, "${shortTitle}" layers luminous archival resin with hand-worked mineral textures and subtle 24k-inspired gold veining. Designed to anchor calm contemporary interiors across daylight and warm evening illumination.`,
    materialFinish: 'Archival multi-layer epoxy resin, mineral pigments, metallic leaf on seasoned birch panel',
    media: [
      {
        url: isLighting ? '/images/gallery-lighting.svg' : isMirror ? '/images/gallery-mirror.svg' : '/images/gallery-lotus.svg',
        alt: shortTitle,
        kind: 'primary',
      },
    ],
    showPrice: true,
    defaultAction: 'enquiry',
    bestseller: false,
    featuredOrder: 99,
    relatedArtworkIds: [],
    status: 'live',
    launch: {
      launchAt: null,
      countdown: false,
      teaserMedia: ['/images/gallery-texture.svg'],
      teaserCopy: '',
      ribbon: 'New Edition',
      homeFeature: false,
      notifyOptIn: true,
      autoPublish: false,
    },
    variants: [
      {
        id: `${id}-v1`,
        artworkId: id,
        name: 'Signature Studio Edition',
        sizeInches,
        priceInr,
        availability: 'made_to_order',
        leadTimeWeeks: '8-10 weeks',
        order: 1,
      },
    ],
  };

  return {
    entityType: 'artwork',
    summary: `Created artwork "${artwork.name}" (${sizeInches}, ₹${priceInr.toLocaleString('en-IN')}) in ${targetGroupSlug}.`,
    data: artwork as unknown as Record<string, unknown>,
  };
}

async function applyPlanToStudio(plan: AdminAiPlan, currentSettings: SiteSettingsHome) {
  const ts = Date.now();
  if (plan.entityType === 'artwork') {
    const raw = plan.data as Partial<ArtworkRecord>;
    const id = raw.id || `art_${ts}`;
    const name = raw.name || 'Untitled Studio Piece';
    const artwork: ArtworkRecord = {
      id,
      slug: raw.slug || `${slugify(name)}-${String(ts).slice(-4)}`,
      name,
      primaryGroupId: raw.primaryGroupId || 'artworks',
      placements: Array.isArray(raw.placements) && raw.placements.length ? raw.placements : [raw.primaryGroupId || 'artworks'],
      themeId: raw.themeId || 'lotus-pond',
      themeSlug: raw.themeSlug || 'lotus-pond',
      variationLabel: raw.variationLabel || 'Atelier Edition',
      shortDescription: raw.shortDescription || 'Original resin and mixed-media studio work.',
      essay: raw.essay || raw.shortDescription || 'Handcrafted to order in the RCA studio.',
      materialFinish: raw.materialFinish || 'Layered archival resin & mixed media',
      media: Array.isArray(raw.media) && raw.media.length
        ? raw.media
        : [{ url: '/images/gallery-lotus.svg', alt: name, kind: 'primary' }],
      showPrice: raw.showPrice ?? true,
      defaultAction: raw.defaultAction === 'consultation' ? 'consultation' : 'enquiry',
      bestseller: Boolean(raw.bestseller),
      featuredOrder: typeof raw.featuredOrder === 'number' ? raw.featuredOrder : 50,
      relatedArtworkIds: Array.isArray(raw.relatedArtworkIds) ? raw.relatedArtworkIds : [],
      status: raw.status || 'live',
      launch: raw.launch || {
        launchAt: null,
        countdown: false,
        teaserMedia: ['/images/gallery-texture.svg'],
        teaserCopy: '',
        ribbon: 'New Edition',
        homeFeature: false,
        notifyOptIn: true,
        autoPublish: false,
      },
      variants:
        Array.isArray(raw.variants) && raw.variants.length
          ? raw.variants.map((v, idx) => ({
              id: v.id || `${id}-v${idx + 1}`,
              artworkId: id,
              name: v.name || `Edition ${idx + 1}`,
              sizeInches: v.sizeInches || '24 x 36 in',
              priceInr: typeof v.priceInr === 'number' ? v.priceInr : null,
              availability: v.availability || 'made_to_order',
              leadTimeWeeks: v.leadTimeWeeks || '8-10 weeks',
              order: v.order ?? idx + 1,
            }))
          : [
              {
                id: `${id}-v1`,
                artworkId: id,
                name: 'Signature Edition',
                sizeInches: '24 x 36 in',
                priceInr: 28000,
                availability: 'made_to_order',
                leadTimeWeeks: '8-10 weeks',
                order: 1,
              },
            ],
    };
    await saveArtwork(artwork);
    return { savedCollection: 'artworks', savedId: artwork.id, savedRecord: artwork };
  }

  if (plan.entityType === 'theme') {
    const raw = plan.data as Partial<ThemeRecord>;
    const id = raw.id || `theme_${ts}`;
    const name = raw.name || 'New Studio Theme';
    const theme: ThemeRecord = {
      id,
      groupId: raw.groupId || 'artworks',
      groupSlug: raw.groupSlug || 'artworks',
      slug: raw.slug || `${slugify(name)}-${String(ts).slice(-4)}`,
      name,
      subtitle: raw.subtitle || 'Studio Series',
      description: raw.description || 'Contemporary resin & mixed-media study.',
      coverImage: raw.coverImage || '/images/gallery-texture.svg',
      order: typeof raw.order === 'number' ? raw.order : 20,
      status: raw.status || 'live',
      launch: raw.launch || {
        launchAt: null,
        countdown: false,
        teaserMedia: ['/images/gallery-texture.svg'],
        teaserCopy: '',
        ribbon: 'New',
        homeFeature: false,
        notifyOptIn: true,
        autoPublish: false,
      },
    };
    await saveTheme(theme);
    return { savedCollection: 'themes', savedId: theme.id, savedRecord: theme };
  }

  if (plan.entityType === 'workshop') {
    const raw = plan.data as Partial<WorkshopEventRecord>;
    const ev: WorkshopEventRecord = {
      id: raw.id || `ws_${ts}`,
      title: raw.title || 'Studio Resin Workshop',
      type: raw.type || 'offline',
      theme: raw.theme || 'Resin & Mixed Media',
      date: raw.date || new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10),
      startTime: raw.startTime || '11:00',
      endTime: raw.endTime || '14:00',
      feeInr: typeof raw.feeInr === 'number' ? raw.feeInr : 4500,
      description: raw.description || 'Hands-on resin casting & pigment layering cohort.',
      city: raw.city || 'Bengaluru',
      venue: raw.venue || 'RCA Studio Atelier',
      status: raw.status || 'live',
      seatsNote: raw.seatsNote,
    };
    await saveWorkshopEvent(ev);
    return { savedCollection: 'workshopEvents', savedId: ev.id, savedRecord: ev };
  }

  if (plan.entityType === 'journal') {
    const raw = plan.data as Partial<JournalPostRecord>;
    const title = raw.title || 'Studio Reflections';
    const post: JournalPostRecord = {
      id: raw.id || `j_${ts}`,
      slug: raw.slug || `${slugify(title)}-${String(ts).slice(-4)}`,
      title,
      excerpt: raw.excerpt || 'Reflections on material craft and ambient light.',
      body: raw.body || 'Handcrafted in calibrated resin layers.',
      coverImage: raw.coverImage || '/images/gallery-lotus.svg',
      coverAlt: raw.coverAlt || title,
      media: Array.isArray(raw.media) ? raw.media : [],
      category: raw.category || 'Journal Notes',
      publishedAt: raw.publishedAt || new Date().toISOString().slice(0, 10),
      author: raw.author || 'Richa Chandrawanshi',
      status: raw.status || 'live',
      seo: raw.seo || { title, description: raw.excerpt || title },
    };
    await saveJournalPost(post);
    return { savedCollection: 'journal', savedId: post.id, savedRecord: post };
  }

  if (plan.entityType === 'form_field') {
    const raw = plan.data as Partial<CustomFormField>;
    const existing = currentSettings.customFormFields || [];
    const field: CustomFormField = {
      id: raw.id || `cf_${ts}`,
      label: raw.label || 'Additional Studio Note',
      type: raw.type || 'text',
      placeholder: raw.placeholder,
      options: raw.options,
      required: Boolean(raw.required),
      active: raw.active ?? true,
      order: existing.length + 1,
    };
    const nextSettings: SiteSettingsHome = {
      ...currentSettings,
      customFormFields: [...existing, field],
    };
    await saveSiteSettings(nextSettings);
    return { savedCollection: 'siteSettings', savedId: 'home', savedRecord: nextSettings };
  }

  if (plan.entityType === 'site_settings') {
    const patch = plan.data as Partial<SiteSettingsHome>;
    const nextSettings: SiteSettingsHome = {
      ...currentSettings,
      ...patch,
      upcomingWorkshopBanner: {
        ...currentSettings.upcomingWorkshopBanner,
        ...(patch.upcomingWorkshopBanner || {}),
      },
      contact: {
        ...currentSettings.contact,
        ...(patch.contact || {}),
      },
    };
    await saveSiteSettings(nextSettings);
    return { savedCollection: 'siteSettings', savedId: 'home', savedRecord: nextSettings };
  }

  return null;
}

export async function GET(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return NextResponse.json({ ai: getAiIntegrationStatus() });
}

export async function POST(request: Request) {
  try {
    const actor = await verifyStaffFromRequest(request);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized studio access' }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      prompt?: string;
      actionHint?: string;
      applyImmediately?: boolean;
      plan?: AdminAiPlan;
    };

    const [{ groups, themes }, settings] = await Promise.all([
      getAllCatalogueData(true),
      getSiteSettings(),
    ]);

    // Direct apply mode for an already-previewed/edited plan
    if (body.plan) {
      const applied = await applyPlanToStudio(body.plan, settings);
      return NextResponse.json({
        ok: true,
        applied: Boolean(applied),
        plan: body.plan,
        result: applied,
      });
    }

    const prompt = String(body.prompt || '').trim();
    const actionHint = String(body.actionHint || 'auto');
    if (!prompt) {
      return NextResponse.json({ error: 'Please describe what you want the AI Agent to create.' }, { status: 400 });
    }

    const systemPrompt = `You are the Admin Studio AI Agent for "${settings.brandName}".
You help the studio owner/editor create or update ANY entity in the dashboard from natural language.
Available groups: ${JSON.stringify(groups.map((g) => ({ id: g.id, slug: g.slug, name: g.name })))}
Available themes: ${JSON.stringify(themes.map((t) => ({ id: t.id, slug: t.slug, name: t.name, groupSlug: t.groupSlug })))}
Available placeholder images (use one of these unless user supplied a URL):
- /images/gallery-lotus.svg
- /images/gallery-ocean.svg
- /images/gallery-lighting.svg
- /images/gallery-functional.svg
- /images/gallery-mirror.svg
- /images/gallery-installation.svg
- /images/gallery-bespoke.svg
- /images/gallery-texture.svg

Target hint: "${actionHint}".
Return ONLY valid JSON with:
{
  "entityType": "artwork" | "theme" | "workshop" | "journal" | "form_field" | "site_settings" | "email_draft",
  "summary": "1-sentence description of what was created",
  "data": { ...complete fields matching the entityType... }
}

Entity shapes:
- artwork: { name, primaryGroupId, placements: [groupSlug], themeId, themeSlug, variationLabel, shortDescription, essay, materialFinish, media: [{url, alt, kind:"primary"}], showPrice: true, defaultAction: "enquiry"|"consultation", status: "live"|"draft"|"coming_soon", variants: [{ name, sizeInches: "e.g. 24 x 36 in", priceInr: number|null, availability: "made_to_order", leadTimeWeeks: "8-10 weeks", order: 1 }] }
- theme: { name, groupId, groupSlug, subtitle, description, coverImage, status: "live"|"coming_soon"|"draft" }
- workshop: { title, type: "offline"|"online"|"private", theme, date: "YYYY-MM-DD", startTime: "11:00", endTime: "14:00", feeInr: number, description, city, venue, status: "live" }
- journal: { title, category, excerpt, body: "multi-paragraph with \\n\\n", coverImage, coverAlt, author: "Richa Chandrawanshi", status: "live" }
- form_field: { label, type: "text"|"textarea"|"select"|"number"|"date", placeholder, options?: string[], required: boolean, active: true }
- site_settings: partial SiteSettingsHome fields (e.g. heroHeadline, heroSubheadline, announcementBarText, ethosQuote)
- email_draft: { subject, message }`;

    const aiRes = await callGrokChat({
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: prompt },
      ],
      temperature: 0.45,
      maxTokens: 1400,
      jsonMode: true,
    });

    let plan: AdminAiPlan | null = null;
    let mode: 'grok' | 'studio_engine' = 'studio_engine';

    if (aiRes.ok) {
      const parsed = extractJsonFromAiText<AdminAiPlan>(aiRes.content);
      if (parsed?.entityType && parsed?.data) {
        plan = parsed;
        mode = 'grok';
      }
    }

    if (!plan) {
      plan = buildFallbackStudioPlan(prompt, actionHint, groups, themes, settings);
    }

    let appliedResult = null;
    if (body.applyImmediately && plan.entityType !== 'email_draft') {
      appliedResult = await applyPlanToStudio(plan, settings);
    }

    return NextResponse.json({
      ok: true,
      mode,
      providerInfo: aiRes.ok ? `${aiRes.provider} (${aiRes.model})` : aiRes.error,
      plan,
      applied: Boolean(appliedResult),
      result: appliedResult,
    });
  } catch (err: unknown) {
    console.error('Admin AI Agent error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin AI Agent failed' },
      { status: 500 }
    );
  }
}
