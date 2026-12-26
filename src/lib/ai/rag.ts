import { formatWorkshopDateRange } from '@/lib/workshopDates';
import type {
  ArtworkRecord,
  CustomCategoryRecord,
  GroupRecord,
  JournalPostRecord,
  SiteSettingsHome,
  ThemeRecord,
  WorkshopConfig,
  WorkshopEventRecord,
} from '@/types/rca';

export type RagSourceType =
  | 'artwork'
  | 'theme'
  | 'group'
  | 'custom_category'
  | 'workshop'
  | 'workshop_faq'
  | 'journal'
  | 'about'
  | 'policy'
  | 'contact';

export interface RagChunk {
  id: string;
  sourceType: RagSourceType;
  title: string;
  content: string;
  url?: string;
  artworkSlug?: string;
  tags: string[];
}

export interface StudioKnowledgeInput {
  groups: GroupRecord[];
  themes: ThemeRecord[];
  artworks: ArtworkRecord[];
  customCategories: CustomCategoryRecord[];
  workshops: {
    config: WorkshopConfig;
    events: WorkshopEventRecord[];
  };
  journal: JournalPostRecord[];
  settings: SiteSettingsHome;
}

const SYNONYM_MAP: Record<string, string[]> = {
  price: ['cost', 'rate', 'inr', 'rupees', 'pricing', 'kitna', 'kitne', 'paisa', 'budget', 'fee', 'dam', 'daam'],
  cost: ['price', 'inr', 'rate', 'fee'],
  kitna: ['price', 'cost', 'inr', 'size', 'fee'],
  kitne: ['price', 'cost', 'inr', 'size', 'fee', 'weeks'],
  size: ['dimension', 'dimensions', 'inch', 'inches', 'bada', 'chota', 'measurement'],
  inches: ['size', 'dimension', 'dimensions'],
  workshop: ['class', 'classes', 'course', 'learn', 'seekhna', 'training', 'session', 'cohort', 'sikhna'],
  learn: ['workshop', 'class', 'session'],
  seekhna: ['workshop', 'learn', 'class'],
  sikhna: ['workshop', 'learn', 'class'],
  delivery: ['shipping', 'dispatch', 'timeline', 'weeks', 'time', 'kab', 'crating', 'courier', 'milega'],
  shipping: ['delivery', 'crating', 'packaging', 'timeline', 'dispatch'],
  kab: ['when', 'date', 'timeline', 'delivery', 'weeks'],
  custom: ['bespoke', 'commission', 'tailor', 'personalize', 'banwana', 'installation', 'apne'],
  bespoke: ['custom', 'commission', 'tailored', 'architect', 'interior'],
  banwana: ['custom', 'bespoke', 'commission', 'order'],
  care: ['clean', 'cleaning', 'maintain', 'maintenance', 'yellowing', 'sunlight', 'dust', 'saaf', 'dhoop'],
  clean: ['care', 'maintenance', 'cloth', 'wipe', 'dust'],
  saaf: ['care', 'clean', 'maintenance'],
  contact: ['whatsapp', 'email', 'phone', 'call', 'number', 'reach', 'location', 'city', 'kahan', 'baat'],
  whatsapp: ['contact', 'phone', 'number', 'chat', 'message'],
  kahan: ['location', 'city', 'venue', 'address', 'where'],
  pay: ['payment', 'upi', 'razorpay', 'advance', 'balance', 'installment', 'cod', 'cash'],
  payment: ['pay', 'upi', 'razorpay', 'advance', 'refund', 'cod'],
  cod: ['payment', 'cash', 'advance', 'order'],
  refund: ['cancel', 'cancellation', 'return', 'policy'],
  artist: ['richa', 'chandrawanshi', 'founder', 'about', 'bio', 'achievements', 'studio', 'kaun'],
  richa: ['artist', 'founder', 'chandrawanshi', 'about', 'bio'],
  light: ['lighting', 'lamp', 'lamps', 'luminaire', 'moon', 'wall', '2700k', 'led'],
  lamp: ['lighting', 'luminaire', 'moon'],
  mirror: ['mirrors', 'reflection', 'aaina', 'sheesha'],
  table: ['functional', 'console', 'furniture', 'coffee'],
};

const HINGLISH_MARKERS = new Set([
  'kya',
  'hai',
  'hain',
  'kaise',
  'kitna',
  'kitne',
  'kab',
  'kahan',
  'kaun',
  'chahiye',
  'batao',
  'bataiye',
  'banwana',
  'mujhe',
  'mera',
  'meri',
  'mere',
  'aap',
  'hum',
  'milega',
  'milegi',
  'hoga',
  'hogi',
  'sakte',
  'sakta',
  'wala',
  'wali',
  'naam',
  'yar',
  'yaar',
  'bhai',
  'thik',
  'theek',
  'accha',
  'achha',
  'nahi',
  'haan',
  'bhai',
  'samjhao',
  'bata',
  'ke',
  'ki',
  'ka',
  'ko',
  'se',
  'me',
  'mein',
  'par',
  'aur',
]);

export function isHinglishQuery(query: string): boolean {
  const words = tokenize(query);
  let hits = 0;
  for (const w of words) {
    if (HINGLISH_MARKERS.has(w)) hits += 1;
  }
  return hits >= 1;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function expandQueryTokens(query: string): string[] {
  const base = tokenize(query);
  const expanded = new Set<string>(base);
  for (const tok of base) {
    const syns = SYNONYM_MAP[tok];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

export function buildStudioKnowledgeIndex(input: StudioKnowledgeInput): RagChunk[] {
  const { groups, themes, artworks, customCategories, workshops, journal, settings } = input;
  const themeMap = new Map(themes.map((t) => [t.id, t]));
  const chunks: RagChunk[] = [];

  for (const g of groups) {
    chunks.push({
      id: `grp:${g.id}`,
      sourceType: 'group',
      title: g.name,
      content: `${g.name} (/collections/${g.slug}): ${g.description} Action: ${g.defaultAction}.`,
      url: `/collections/${g.slug}`,
      tags: ['collection', 'catalogue', g.slug, g.name],
    });
  }

  for (const t of themes) {
    chunks.push({
      id: `thm:${t.id}`,
      sourceType: 'theme',
      title: t.name,
      content: `${t.name} (${t.subtitle || 'Series'} under ${t.groupSlug}). Status: ${t.status}. ${t.description}${
        t.launch.launchAt ? ` Launch date: ${t.launch.launchAt}.` : ''
      }`,
      url: t.status === 'coming_soon' ? `/coming-soon/${t.slug}` : `/collections/${t.groupSlug}/${t.slug}`,
      tags: ['theme', 'series', t.slug, t.groupSlug, t.name],
    });
  }

  for (const art of artworks) {
    const themeName = themeMap.get(art.themeId)?.name || art.themeSlug;
    const variantDesc = art.variants
      .map((v) => {
        const pricePart =
          art.showPrice && typeof v.priceInr === 'number'
            ? `₹${v.priceInr.toLocaleString('en-IN')}`
            : 'Price on enquiry';
        return `${v.name} (${v.sizeInches || 'Custom inches'}): ${pricePart}, ${v.availability.replace(/_/g, ' ')}, lead time ${v.leadTimeWeeks}`;
      })
      .join('; ');

    chunks.push({
      id: `art:${art.id}`,
      sourceType: 'artwork',
      title: art.name,
      content: `${art.name} (${themeName}, categories: ${art.placements.join(', ')}). Material: ${art.materialFinish}. ${art.shortDescription} ${art.essay} Sizes & Pricing: ${variantDesc || 'Custom sizing available'}.`,
      url: art.status === 'coming_soon' ? `/coming-soon/${art.themeSlug || art.slug}` : `/artworks/${art.slug}`,
      artworkSlug: art.slug,
      tags: ['artwork', 'price', 'size', 'inches', art.slug, art.themeSlug, ...art.placements],
    });
  }

  for (const cat of customCategories) {
    chunks.push({
      id: `cat:${cat.id}`,
      sourceType: 'custom_category',
      title: cat.title,
      content: `${cat.title}: ${cat.description} Highlights: ${cat.highlights.join(', ')}.`,
      url: `/collections/${cat.groupSlug}`,
      tags: ['bespoke', 'installation', 'custom', 'commission', cat.groupSlug],
    });
  }

  for (const ev of workshops.events) {
    chunks.push({
      id: `ws:${ev.id}`,
      sourceType: 'workshop',
      title: ev.title,
      content: `${ev.title} (${ev.type} workshop, theme: ${ev.theme}). City: ${ev.city}, Venue: ${ev.venue}. Date: ${formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)} (${ev.startTime}–${ev.endTime} IST). Fee: ${
        ev.feeInr != null ? `₹${ev.feeInr.toLocaleString('en-IN')}` : 'On enquiry'
      }. Status: ${ev.status}. ${ev.description} ${ev.seatsNote || ''}`,
      url: '/workshops',
      tags: ['workshop', 'class', 'session', ev.type, ev.city, ev.theme],
    });
  }

  if (workshops.config) {
    const tierText = workshops.config.privateTiers
      .map(
        (t) =>
          `${t.label} (${t.participantRange}): ${
            t.minimumBillingInr != null
              ? `Minimum ₹${t.minimumBillingInr.toLocaleString('en-IN')}`
              : 'Custom quote'
          }. ${t.notes}`
      )
      .join(' | ');
    chunks.push({
      id: 'ws:private-tiers',
      sourceType: 'workshop',
      title: 'Private & Corporate Workshops',
      content: `Private workshops are available for groups, celebrations, and corporate offsites. Themes: ${workshops.config.privateThemes.join(', ')}. Tiers: ${tierText}. Active offers: ${
        workshops.config.offers.filter((o) => o.active).map((o) => `${o.title}: ${o.terms}`).join(' | ') || 'None'
      }`,
      url: '/workshops',
      tags: ['workshop', 'private', 'corporate', 'group', 'fee', 'price'],
    });

    for (let i = 0; i < workshops.config.faqs.length; i++) {
      const faq = workshops.config.faqs[i];
      chunks.push({
        id: `wsfaq:${i}`,
        sourceType: 'workshop_faq',
        title: faq.question,
        content: faq.answer,
        url: '/workshops',
        tags: ['workshop', 'faq', 'question'],
      });
    }
  }

  for (const post of journal) {
    chunks.push({
      id: `jnl:${post.id}`,
      sourceType: 'journal',
      title: post.title,
      content: `${post.excerpt} ${post.body}`,
      url: `/journal/${post.slug}`,
      tags: ['journal', 'guide', 'care', 'resin', post.category],
    });
  }

  chunks.push({
    id: 'about:artist',
    sourceType: 'about',
    title: `About ${settings.brandName}`,
    content: `${settings.brandName} (${settings.brandTagline}). Philosophy: "${settings.ethosQuote}". ${settings.about.bioParagraphs.join(' ')} Achievements: ${settings.about.achievements.join('; ')}.`,
    url: '/about',
    tags: ['about', 'artist', 'richa', 'chandrawanshi', 'studio', 'bio'],
  });

  chunks.push({
    id: 'process:commissions',
    sourceType: 'policy',
    title: 'Ordering, Pricing & Payment Process',
    content: `No shopping cart or Cash on Delivery is used. Collectors submit an Order / Enquiry Request on /order-request with preferred dimensions in inches. The studio confirms pricing + crating/shipping, then shares an official payment link (/pay/RCA-YYYY-####) supporting Razorpay, UPI QR, and manual UPI verification. Standard handcrafted lead time: 8–10 weeks.`,
    url: '/order-request',
    tags: ['order', 'enquiry', 'commission', 'payment', 'upi', 'razorpay', 'cod', 'process'],
  });

  chunks.push({
    id: 'contact:details',
    sourceType: 'contact',
    title: 'Contact & Location',
    content: `Business Name: ${settings.brandName}. Studio Address: ${settings.contact.studioAddress || settings.contact.studioCity}. Official WhatsApp: ${settings.contact.whatsappDisplay}. Email ID: ${settings.contact.email}. Instagram: ${settings.contact.instagramHandle} (${settings.contact.instagramUrl}).${settings.contact.facebookUrl ? ` Facebook: ${settings.contact.facebookUrl}.` : ''}`,
    url: '/contact',
    tags: ['contact', 'whatsapp', 'email', 'instagram', 'facebook', 'address', 'location', 'city', 'phone', 'bengaluru'],
  });

  for (const [key, doc] of Object.entries(settings.legal)) {
    chunks.push({
      id: `legal:${key}`,
      sourceType: 'policy',
      title: doc.title,
      content: doc.body,
      url: `/legal/${key}`,
      tags: ['policy', 'legal', key, 'shipping', 'delivery', 'refund', 'terms', 'privacy'],
    });
  }

  return chunks;
}

export function retrieveRelevantChunks(
  query: string,
  chunks: RagChunk[],
  topK = 8
): { chunks: RagChunk[]; matchedArtworkSlugs: string[] } {
  const expandedTokens = expandQueryTokens(query);
  const rawTokens = tokenize(query);
  const cleanQuery = query.toLowerCase().trim();

  const scored = chunks.map((chunk) => {
    const titleLower = chunk.title.toLowerCase();
    const bodyLower = chunk.content.toLowerCase();
    const tagsLower = chunk.tags.join(' ').toLowerCase();
    let score = 0;

    if (cleanQuery.length > 3 && (titleLower.includes(cleanQuery) || bodyLower.includes(cleanQuery))) {
      score += 12;
    }

    for (const tok of rawTokens) {
      if (titleLower.includes(tok)) score += 6;
      if (tagsLower.includes(tok)) score += 4;
      if (bodyLower.includes(tok)) score += 2.5;
    }

    for (const tok of expandedTokens) {
      if (titleLower.includes(tok)) score += 2.5;
      if (tagsLower.includes(tok)) score += 2;
      if (bodyLower.includes(tok)) score += 1;
    }

    if (chunk.sourceType === 'policy' || chunk.sourceType === 'contact' || chunk.sourceType === 'about') {
      score += 0.2;
    }

    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((s) => s.score > 0).slice(0, topK).map((s) => s.chunk);
  const selected = top.length > 0 ? top : chunks.slice(0, Math.min(topK, chunks.length));

  const matchedArtworkSlugs = Array.from(
    new Set(selected.map((c) => c.artworkSlug).filter((s): s is string => Boolean(s)))
  ).slice(0, 3);

  return { chunks: selected, matchedArtworkSlugs };
}

function summarizeArtwork(art: ArtworkRecord): string {
  const priced = art.variants
    .map((v) => ({
      size: v.sizeInches || v.name,
      price: art.showPrice && typeof v.priceInr === 'number' ? v.priceInr : null,
      lead: v.leadTimeWeeks,
    }));
  const first = priced[0];
  const priceText =
    first?.price != null
      ? `starting at ₹${Math.min(...priced.map((p) => p.price ?? Infinity)).toLocaleString('en-IN')}`
      : 'Price on enquiry';
  const sizesText = priced.map((p) => `${p.size}${p.price != null ? ` (₹${p.price.toLocaleString('en-IN')})` : ''}`).join(', ');
  return `• **${art.name}** — ${art.shortDescription} Sizes: ${sizesText || 'Custom inches'} (${priceText}, lead time ${first?.lead || '8-10 weeks'}).`;
}

export function synthesizeRagFallbackReply(params: {
  query: string;
  retrieved: RagChunk[];
  artworks?: ArtworkRecord[];
  workshops?: WorkshopEventRecord[];
  workshopConfig?: WorkshopConfig;
  settings: SiteSettingsHome;
}): { reply: string; suggestedPrompts: string[]; matchedSlugs: string[] } {
  const { query, retrieved, artworks = [], workshops = [], workshopConfig, settings } = params;
  const q = query.toLowerCase().trim();
  const hinglish = isHinglishQuery(q);
  const tokens = expandQueryTokens(q);

  // 1. Greetings / Small Talk
  const isPureGreeting =
    /^(hi+|hello+|hey+|namaste|hola|good\s*(morning|afternoon|evening)|kaise\s*ho|how\s*are\s*you|kya\s*haal|who\s*are\s*you|aap\s*kaun)\b[?!.\s]*$/i.test(
      q
    ) || (tokens.length <= 3 && (q.includes('kaise ho') || q.includes('how are you') || q.includes('hello') || q === 'hi'));

  if (isPureGreeting) {
    return {
      reply: hinglish
        ? `Namaste! Main ${settings.brandName} ka Art Assistant hoon — bilkul badhiya hoon! Aap mujhse kisi bhi artwork ki price aur size (inches me), custom wall commission, upcoming workshops, resin care, ya delivery ke baare me kuch bhi pooch sakte hain. Batayein, aaj main aapki kya madad kar sakta hoon?`
        : `Hello! I am the Art Assistant for ${settings.brandName}. You can ask me anything about our handcrafted resin artworks, sizes in inches, pricing, upcoming workshops, bespoke commissions, resin care, or shipping timelines. What are you looking to explore today?`,
      suggestedPrompts: [
        'Suggest resin art for my living room',
        'Upcoming workshops & fees',
        'How do custom orders & delivery work?',
      ],
      matchedSlugs: [],
    };
  }

  // 2. Thanks / Closing
  if (/^(thanks|thank\s*you|thx|shukriya|dhanyawad|ok+|okay|cool|great|bye|goodbye)[!.\s]*$/i.test(q)) {
    return {
      reply: hinglish
        ? `Aapka swagat hai! Agar aapko koi artwork pasand aaye ya custom size banwana ho, to aap /order-request par enquiry bhej sakte hain ya WhatsApp (${settings.contact.whatsappDisplay}) par seedha baat kar sakte hain.`
        : `You're very welcome! Whenever you're ready, you can submit an enquiry on /order-request or reach us directly on WhatsApp (${settings.contact.whatsappDisplay}).`,
      suggestedPrompts: ['Browse Lotus Pond collection', 'Show sculptural lighting', 'Contact details'],
      matchedSlugs: [],
    };
  }

  // 3. Budget / Price extraction (e.g. "under 30000", "30k")
  const budgetMatch = q.match(/(?:under|below|less\s*than|within|max|budget|tak)\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)(k)?/i);
  const maxBudget = budgetMatch
    ? Number(budgetMatch[1].replace(/,/g, '')) * (budgetMatch[2] ? 1000 : 1)
    : null;

  if (maxBudget && artworks.length > 0) {
    const inBudget = artworks.filter(
      (a) =>
        a.showPrice &&
        a.variants.some((v) => typeof v.priceInr === 'number' && v.priceInr <= maxBudget)
    );
    if (inBudget.length > 0) {
      const picks = inBudget.slice(0, 3);
      return {
        reply: hinglish
          ? `₹${maxBudget.toLocaleString('en-IN')} ke budget ke andar yeh handcrafted pieces available hain:\n\n${picks
              .map(summarizeArtwork)
              .join('\n')}\n\nAgar aapko koi pasand aaye to aap size select karke /order-request par enquiry bhej sakte hain.`
          : `Here are handcrafted pieces available within ₹${maxBudget.toLocaleString('en-IN')}:\n\n${picks
              .map(summarizeArtwork)
              .join('\n')}\n\nYou can view each piece or submit an enquiry on /order-request.`,
        suggestedPrompts: ['Show sculptural lighting', 'How long does delivery take?', 'Custom sizes available?'],
        matchedSlugs: picks.map((p) => p.slug),
      };
    }
  }

  // 4. COD / Payment / Ordering Policy questions
  if (
    q.includes('cod') ||
    q.includes('cash on delivery') ||
    q.includes('cart') ||
    (tokens.includes('payment') && (q.includes('how') || q.includes('kaise') || q.includes('upi') || q.includes('advance')))
  ) {
    return {
      reply: hinglish
        ? `Har piece order par handcrafted banaya jaata hai, isliye shopping cart ya Cash on Delivery (COD) available nahi hai.\n\nOrder karne ka process simple hai:\n1. /order-request par apna artwork aur size (inches me) submit karein.\n2. Hum availability confirm karke aapko official payment link (/pay/RCA-YYYY-####) bhejte hain.\n3. Aap Razorpay, UPI QR, ya manual UPI ke through advance ya full payment kar sakte hain.`
        : `Because every piece is handcrafted to order, we don't use a shopping cart or Cash on Delivery (COD).\n\nInstead, you submit an Order / Enquiry Request on /order-request with your preferred dimensions in inches. Once confirmed, we send your verified payment link (/pay/RCA-YYYY-####) supporting Razorpay and UPI (advance or full payment).`,
      suggestedPrompts: ['What is the delivery timeline?', 'Show popular artworks', 'Contact on WhatsApp'],
      matchedSlugs: [],
    };
  }

  // 5. Workshop specific questions (including city check)
  if (
    tokens.includes('workshop') ||
    q.includes('class') ||
    q.includes('seekh') ||
    q.includes('sikh') ||
    q.includes('private session')
  ) {
    const liveWs = workshops.filter((w) => w.status === 'live');
    const cityHit = liveWs.filter((w) => q.includes(w.city.toLowerCase()));
    const askedUnknownCity = ['jaipur', 'pune', 'hyderabad', 'kolkata', 'chennai', 'ahmedabad', 'goa', 'indore', 'lucknow'].find((c) =>
      q.includes(c)
    );

    if (askedUnknownCity && cityHit.length === 0) {
      return {
        reply: hinglish
          ? `Abhi ${askedUnknownCity.charAt(0).toUpperCase() + askedUnknownCity.slice(1)} me koi scheduled public workshop nahi hai, lekin aap humare **Online Live Workshops** join kar sakte hain ya apne group ke liye **Private Workshop** book kar sakte hain!\n\nAbhi live workshops:\n${liveWs
              .slice(0, 3)
              .map((w) => `• **${w.title}** — ${w.city}, ${w.date} (${w.feeInr ? `₹${w.feeInr.toLocaleString('en-IN')}` : 'Fee on enquiry'})`)
              .join('\n')}`
          : `We don't currently have a public cohort scheduled in ${askedUnknownCity.charAt(0).toUpperCase() + askedUnknownCity.slice(1)}, though you can join our **Online Live** sessions or request a **Private Group Workshop** in your city!\n\nCurrently scheduled cohorts:\n${liveWs
              .slice(0, 3)
              .map((w) => `• **${w.title}** — ${w.city}, ${w.date} (${w.feeInr ? `₹${w.feeInr.toLocaleString('en-IN')}` : 'Fee on enquiry'})`)
              .join('\n')}`,
        suggestedPrompts: ['Tell me about private workshop pricing', 'Workshop FAQs', 'Contact on WhatsApp'],
        matchedSlugs: [],
      };
    }

    const list = (cityHit.length > 0 ? cityHit : liveWs).slice(0, 3);
    const tierNote = workshopConfig?.privateTiers
      ? `Private group workshops bhi available hain (Small/Medium/Large groups, themes: ${workshopConfig.privateThemes.slice(0, 3).join(', ')}).`
      : '';
    return {
      reply: hinglish
        ? `Humare upcoming resin & mixed-media workshops:\n\n${list
            .map(
              (w) =>
                `• **${w.title}** (${w.type}) — ${w.city} (${w.venue}), Date: ${w.date}, Time: ${w.startTime}–${w.endTime} IST, Fee: ${
                  w.feeInr != null ? `₹${w.feeInr.toLocaleString('en-IN')}` : 'On enquiry'
                }`
            )
            .join('\n')}\n\n${tierNote} Register karne ke liye /workshops page par jayein.`
        : `Here are our upcoming resin & mixed-media workshops:\n\n${list
            .map(
              (w) =>
                `• **${w.title}** (${w.type}) — ${w.city} (${w.venue}), ${w.date}, ${w.startTime}–${w.endTime} IST, Fee: ${
                  w.feeInr != null ? `₹${w.feeInr.toLocaleString('en-IN')}` : 'On enquiry'
                }`
            )
            .join('\n')}\n\nAll studio materials are included for offline cohorts. You can reserve your seat directly on /workshops.`,
      suggestedPrompts: ['Do beginners need prior experience?', 'Tell me about private group workshops', 'Explore wall artworks'],
      matchedSlugs: [],
    };
  }

  // 6. Specific Artwork / Category / Size / Material Match from RAG chunks
  const matchedArtChunks = retrieved.filter((c) => c.sourceType === 'artwork' && c.artworkSlug);
  const matchedArtworks = matchedArtChunks
    .map((c) => artworks.find((a) => a.slug === c.artworkSlug))
    .filter((a): a is ArtworkRecord => Boolean(a))
    .slice(0, 3);

  const nonArtChunks = retrieved.filter((c) => c.sourceType !== 'artwork' && c.sourceType !== 'group' && c.sourceType !== 'theme');

  // If query specifically asks about policy, care, contact, or artist bio and non-art chunk scored high
  if (
    nonArtChunks.length > 0 &&
    (tokens.includes('care') ||
      tokens.includes('clean') ||
      tokens.includes('saaf') ||
      tokens.includes('refund') ||
      tokens.includes('shipping') ||
      tokens.includes('delivery') ||
      tokens.includes('contact') ||
      tokens.includes('whatsapp') ||
      tokens.includes('richa') ||
      tokens.includes('artist'))
  ) {
    const primary = nonArtChunks[0];
    const secondary = nonArtChunks[1];
    const answerBody = [primary, secondary]
      .filter(Boolean)
      .map((item) => {
        const sentences = item!.content.split(/(?<=[.!?])\s+/).filter(Boolean);
        return `**${item!.title}**: ${sentences.slice(0, 3).join(' ')}`;
      })
      .join('\n\n');

    return {
      reply: `${answerBody}\n\n${
        hinglish
          ? `Koi aur detail chahiye ho to batayein, ya WhatsApp (${settings.contact.whatsappDisplay}) par connect karein.`
          : `Let me know if you'd like more details, or reach us directly on WhatsApp (${settings.contact.whatsappDisplay}).`
      }`,
      suggestedPrompts: ['Show wall artworks & prices', 'How do bespoke commissions work?', 'Upcoming workshops'],
      matchedSlugs: matchedArtworks.map((a) => a.slug),
    };
  }

  // 7. Artwork recommendations / room / gift / specific piece answers
  if (matchedArtworks.length > 0) {
    const intro = hinglish
      ? `Aapke sawaal ke hisaab se yeh handcrafted works sabse best match hain:`
      : `Based on what you're looking for, here are the closest matches from our studio collection:`;

    const outro = hinglish
      ? `Kisi bhi piece ka custom size (inches me) ya colour palette tweak karne ke liye aap /order-request par enquiry bhej sakte hain.`
      : `Each piece is handcrafted to order and can be tailored in inches to suit your wall or room palette via /order-request.`;

    return {
      reply: `${intro}\n\n${matchedArtworks.map(summarizeArtwork).join('\n')}\n\n${outro}`,
      suggestedPrompts: [
        `What sizes does ${matchedArtworks[0].name} come in?`,
        'How long does delivery take?',
        'How do I care for resin art?',
      ],
      matchedSlugs: matchedArtworks.map((a) => a.slug),
    };
  }

  // 8. General informative fallback grounded in top retrieved chunk
  const topChunk = retrieved[0];
  if (topChunk) {
    const snippet = topChunk.content.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ');
    return {
      reply: hinglish
        ? `**${topChunk.title}**: ${snippet}\n\nAgar aapka koi specific custom requirement hai (jaise wall size, colour theme, ya bulk gifting), to aap /order-request par enquiry bhej sakte hain ya WhatsApp (${settings.contact.whatsappDisplay}) par pooch sakte hain.`
        : `**${topChunk.title}**: ${snippet}\n\nIf you have a specific custom requirement (dimensions in inches, custom palette, or spatial installation), you can submit an enquiry on /order-request or message us on WhatsApp (${settings.contact.whatsappDisplay}).`,
      suggestedPrompts: [
        'Suggest resin wall artworks',
        'Tell me about sculptural lighting',
        'Upcoming workshops & fees',
      ],
      matchedSlugs: [],
    };
  }

  return {
    reply: hinglish
      ? `Main ${settings.brandName} ke artworks, sizes (inches me), prices, workshops, aur custom commissions ke baare me madad kar sakta hoon. Seedha baat karne ke liye WhatsApp (${settings.contact.whatsappDisplay}) par message karein.`
      : `I can help with artworks, inch sizes, pricing, workshops, and bespoke commissions at ${settings.brandName}. Feel free to ask a specific question or reach us on WhatsApp (${settings.contact.whatsappDisplay}).`,
    suggestedPrompts: ['Show resin wall artworks', 'Upcoming workshops', 'Contact studio'],
    matchedSlugs: [],
  };
}
