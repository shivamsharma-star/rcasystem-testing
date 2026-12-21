import type { MetadataRoute } from 'next';
import { getAllCatalogueData, getJournalPosts } from '@/lib/firebase/repository';

export const dynamic = 'force-dynamic';

function resolveSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const vercelUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  return 'http://localhost:3000';
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = resolveSiteUrl();
  const now = new Date();
  const [{ groups, themes, artworks }, journal] = await Promise.all([
    getAllCatalogueData(false),
    getJournalPosts(false),
  ]);

  const staticRoutes = [
    '',
    '/artworks',
    '/custom-artworks',
    '/workshops',
    '/collaborations',
    '/journal',
    '/about',
    '/contact',
    '/order-request',
    '/legal/privacy',
    '/legal/terms',
    '/legal/shipping',
    '/legal/refund',
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : route === '/artworks' || route === '/custom-artworks' ? 0.9 : 0.75,
  }));

  const groupRoutes = groups.map((g) => ({
    url: `${siteUrl}/collections/${g.slug}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.85,
  }));

  const themeRoutes = themes.map((t) => ({
    url:
      t.status === 'coming_soon'
        ? `${siteUrl}/coming-soon/${t.slug}`
        : `${siteUrl}/collections/${t.groupSlug}/${t.slug}`,
    lastModified: now,
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));

  const artworkRoutes = artworks
    .filter((a) => a.status === 'live')
    .map((a) => ({
      url: `${siteUrl}/artworks/${a.slug}`,
      lastModified: now,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));

  const journalRoutes = journal.map((j) => ({
    url: `${siteUrl}/journal/${j.slug}`,
    lastModified: j.publishedAt ? new Date(j.publishedAt) : now,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...groupRoutes, ...themeRoutes, ...artworkRoutes, ...journalRoutes];
}
