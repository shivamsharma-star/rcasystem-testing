import React from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getAllCatalogueData, getSiteSettings } from '@/lib/firebase/repository';
import { ArtworkDetailClient } from '@/components/catalogue/ArtworkDetailClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { artworks } = await getAllCatalogueData(false);
  const artwork = artworks.find((a) => a.slug === slug);
  if (!artwork) return { title: 'Artwork Not Found' };

  return {
    title: artwork.seo?.title || artwork.name,
    description: artwork.seo?.description || artwork.shortDescription,
    alternates: { canonical: `/artworks/${artwork.slug}` },
  };
}

export default async function ArtworkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ groups, themes, artworks, sizes, subtypes }, settings] = await Promise.all([
    getAllCatalogueData(false),
    getSiteSettings(),
  ]);

  const artwork = artworks.find((a) => a.slug === slug);
  if (!artwork) notFound();

  if (artwork.status === 'coming_soon') {
    redirect(`/coming-soon/${artwork.themeSlug || artwork.slug}`);
  }

  const group = groups.find(
    (g) => g.id === artwork.primaryGroupId || artwork.placements.includes(g.slug)
  );
  const theme = themes.find((t) => t.id === artwork.themeId);
  const subtype = artwork.subtypeId ? subtypes.find((s) => s.id === artwork.subtypeId) : undefined;
  const themesMap = Object.fromEntries(themes.map((t) => [t.id, t]));

  const relatedArtworks = artwork.relatedArtworkIds
    .map((id) => artworks.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a && a.status === 'live'))
    .slice(0, 4);

  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: artwork.name,
    description: artwork.shortDescription,
    category: theme?.name || group?.name || 'Artwork',
    brand: { '@type': 'Brand', name: 'Richa Chandrawanshi Arts' },
    image: artwork.media[0]?.url,
    ...(artwork.showPrice && artwork.variants[0]?.priceInr
      ? {
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: artwork.variants[0].priceInr,
            availability: 'https://schema.org/MadeToOrder',
          },
        }
      : {}),
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(productJsonLd) }}
      />
      <ArtworkDetailClient
        artwork={artwork}
        group={group}
        theme={theme}
        subtype={subtype}
        sizes={sizes}
        relatedArtworks={relatedArtworks}
        themesMap={themesMap}
        whatsappNumber={settings.contact.whatsappNumber}
      />
    </>
  );
}
