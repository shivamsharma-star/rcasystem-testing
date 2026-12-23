import type { ArtworkRecord, CustomCategoryRecord } from '@/types/rca';

/**
 * Returns true if the URL is empty or points to one of the built-in placeholder SVGs.
 */
export function isPlaceholderGallerySvg(url?: string): boolean {
  if (!url) return true;
  return /^\/images\/gallery-[^/]+\.svg(\?|$)/i.test(url.trim());
}

/**
 * Picks a category's own real uploaded/linked image first; if it's empty or still
 * a placeholder SVG, falls back to a real photo from a matching live artwork
 * (e.g. "Lotus Pond Flooring" -> "Artistic Flooring").
 */
export function resolveCustomCategoryImage(
  cat: CustomCategoryRecord,
  artworks: ArtworkRecord[]
): { url: string; alt: string } {
  const ownUrl = cat.gallery?.[0]?.url?.trim() || '';
  const ownAlt = cat.gallery?.[0]?.alt || cat.title;

  if (ownUrl && !isPlaceholderGallerySvg(ownUrl)) {
    return { url: ownUrl, alt: ownAlt };
  }

  const catTitleLower = cat.title.toLowerCase();
  const catSubLower = (cat.subtitle || '').toLowerCase();
  const catHighlightsLower = (cat.highlights || []).map((h) => h.toLowerCase());

  const matchedArt = artworks.find((art) => {
    const primaryMedia = art.media?.find((m) => m.url && !isPlaceholderGallerySvg(m.url));
    if (!primaryMedia) return false;
    const artNameLower = art.name.toLowerCase();
    const artVarLower = (art.variationLabel || '').toLowerCase();
    if (artVarLower && (artVarLower === catTitleLower || catTitleLower.includes(artVarLower))) {
      return true;
    }
    if (
      catSubLower.includes(artNameLower) ||
      catHighlightsLower.some((h) => h.includes(artNameLower))
    ) {
      return true;
    }
    return false;
  });

  const matchedMedia = matchedArt?.media?.find((m) => m.url && !isPlaceholderGallerySvg(m.url));
  if (matchedMedia) {
    return { url: matchedMedia.url, alt: matchedMedia.alt || cat.title };
  }

  return { url: ownUrl || '/images/gallery-bespoke.svg', alt: ownAlt };
}

/**
 * Default 6 architectural commission discipline cards for /custom-artworks.
 * Used when "Hardcoded Mode" is ON, or as a one-click starter template in Admin Dashboard.
 */
export const DEFAULT_CUSTOM_ARTWORK_CARDS: CustomCategoryRecord[] = [
  {
    id: 'custom-wall-art',
    groupSlug: 'bespoke-art',
    slug: 'custom-wall-art',
    title: 'Custom Wall Art',
    subtitle: 'Bespoke themes and commissions',
    description: 'Bespoke themes and commissions',
    highlights: ['Custom inch proportions', 'Layered resin pigments & mineral textures'],
    gallery: [{ url: '/images/gallery-lotus.svg', alt: 'Custom Wall Art', kind: 'primary' }],
    exploreHref: '/order-request?type=consultation&artwork=Custom%20Wall%20Art',
    showOnCustomPage: true,
    order: 1,
    status: 'live',
  },
  {
    id: 'functional-art',
    groupSlug: 'functional-art',
    slug: 'functional-art',
    title: 'Functional Art',
    subtitle: 'Tables, mirrors and furniture',
    description: 'Tables, mirrors and furniture',
    highlights: ['Tables, mirrors and sculpted furniture', 'Made to order'],
    gallery: [{ url: '/images/gallery-functional.svg', alt: 'Functional Art', kind: 'primary' }],
    exploreHref: '/collections/functional-art',
    showOnCustomPage: true,
    order: 2,
    status: 'live',
  },
  {
    id: 'installations',
    groupSlug: 'art-installations',
    slug: 'installations',
    title: 'Installations',
    subtitle: 'Floors, bars, walls and commercial spaces',
    description: 'Floors, bars, walls and commercial spaces',
    highlights: ['Residential & commercial scale', 'On-site technical consultation'],
    gallery: [{ url: '/images/gallery-bespoke.svg', alt: 'Installations', kind: 'primary' }],
    exploreHref: '/collections/art-installations',
    showOnCustomPage: true,
    order: 3,
    status: 'live',
  },
  {
    id: 'floral-preservation',
    groupSlug: 'bespoke-art',
    slug: 'floral-preservation',
    title: 'Floral Preservation',
    subtitle: 'Wedding flowers, bouquets and varmalas',
    description: 'Wedding flowers, bouquets and varmalas',
    highlights: ['Wedding bouquets & varmalas', 'UV-stabilized archival resin'],
    gallery: [{ url: '/images/gallery-room-lotus.svg', alt: 'Floral Preservation', kind: 'primary' }],
    exploreHref: '/order-request?type=consultation&artwork=Floral%20Preservation',
    showOnCustomPage: true,
    order: 4,
    status: 'live',
  },
  {
    id: 'memory-preservation',
    groupSlug: 'bespoke-art',
    slug: 'memory-preservation',
    title: 'Memory Preservation',
    subtitle: 'Personal keepsakes and special moments',
    description: 'Personal keepsakes and special moments',
    highlights: ['Personal keepsakes & heirloom pieces', 'Custom sizing'],
    gallery: [{ url: '/images/gallery-hero.svg', alt: 'Memory Preservation', kind: 'primary' }],
    exploreHref: '/order-request?type=consultation&artwork=Memory%20Preservation',
    showOnCustomPage: true,
    order: 5,
    status: 'live',
  },
  {
    id: 'bespoke-projects',
    groupSlug: 'bespoke-art',
    slug: 'bespoke-projects',
    title: 'Bespoke Projects',
    subtitle: 'Other residential and commercial work',
    description: 'Other residential and commercial work',
    highlights: ['Architect & interior designer collaboration', 'Site-specific execution'],
    gallery: [{ url: '/images/gallery-lighting.svg', alt: 'Bespoke Projects', kind: 'primary' }],
    exploreHref: '/order-request?type=consultation&artwork=Bespoke%20Architectural%20Project',
    showOnCustomPage: true,
    order: 6,
    status: 'live',
  },
];
