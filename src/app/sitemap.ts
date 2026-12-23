import type { MetadataRoute } from 'next';
import { getAllCatalogueData, getJournalPosts } from '@/lib/firebase/repository';

export const dynamic = 'force-dynamic';

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  }
  return 'http://localhost:3000';
}

function safeDate(value?: string | null, fallback = new Date()): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = resolveSiteUrl();
  const now = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    { path: '', priority: 1.0, changeFrequency: 'daily' as const },
    { path: '/artworks', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/custom-artworks', priority: 0.9, changeFrequency: 'weekly' as const },
    { path: '/workshops', priority: 0.85, changeFrequency: 'weekly' as const },
    { path: '/collaborations', priority: 0.75, changeFrequency: 'monthly' as const },
    { path: '/journal', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/about', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/contact', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/order-request', priority: 0.75, changeFrequency: 'monthly' as const },
    { path: '/legal/privacy', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/legal/terms', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/legal/shipping', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/legal/refund', priority: 0.4, changeFrequency: 'yearly' as const },
    { path: '/devlopedby', priority: 0.5, changeFrequency: 'yearly' as const },
  ].map((entry) => ({
    url: `${siteUrl}${entry.path}`,
    lastModified: now,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));

  let groupRoutes: MetadataRoute.Sitemap = [];
  let themeRoutes: MetadataRoute.Sitemap = [];
  let artworkRoutes: MetadataRoute.Sitemap = [];
  let journalRoutes: MetadataRoute.Sitemap = [];

  try {
    const [{ groups, themes, artworks }, journal] = await Promise.all([
      getAllCatalogueData(false),
      getJournalPosts(false),
    ]);

    groupRoutes = groups
      .filter((g) => g.slug && (g.status === 'live' || g.status === 'coming_soon'))
      .map((g) => ({
        url: `${siteUrl}/collections/${g.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.85,
      }));

    themeRoutes = themes
      .filter((t) => t.slug && (t.status === 'live' || t.status === 'coming_soon'))
      .map((t) => ({
        url:
          t.status === 'coming_soon'
            ? `${siteUrl}/coming-soon/${t.slug}`
            : `${siteUrl}/collections/${t.groupSlug}/${t.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }));

    artworkRoutes = artworks
      .filter((a) => a.slug && a.status === 'live')
      .map((a) => ({
        url: `${siteUrl}/artworks/${a.slug}`,
        lastModified: safeDate((a as { updatedAt?: string }).updatedAt, now),
        changeFrequency: 'weekly' as const,
        priority: 0.8,
      }));

    journalRoutes = journal
      .filter((j) => j.slug && j.status === 'live')
      .map((j) => ({
        url: `${siteUrl}/journal/${j.slug}`,
        lastModified: safeDate(j.publishedAt, now),
        changeFrequency: 'monthly' as const,
        priority: 0.7,
      }));
  } catch (err) {
    console.error('[sitemap] Dynamic route generation warning:', err);
  }

  // Deduplicate URLs in case any dynamic slug collides
  const seen = new Set<string>();
  return [...staticRoutes, ...groupRoutes, ...themeRoutes, ...artworkRoutes, ...journalRoutes].filter(
    (entry) => {
      if (seen.has(entry.url)) return false;
      seen.add(entry.url);
      return true;
    }
  );
}
