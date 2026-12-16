import React from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { ComingSoonClient } from '@/components/catalogue/ComingSoonClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { themes, artworks } = await getAllCatalogueData(false);
  const theme = themes.find((t) => t.slug === slug);
  const artwork = artworks.find((a) => a.slug === slug);
  const title = theme?.name || artwork?.name;
  if (!title) return { title: 'Coming Soon' };
  return {
    title: `${title} — Coming Soon`,
    description: theme?.description || artwork?.shortDescription,
  };
}

export default async function ComingSoonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { themes, artworks } = await getAllCatalogueData(false);

  const theme = themes.find((t) => t.slug === slug);
  if (theme) {
    if (theme.status === 'live') {
      redirect(`/collections/${theme.groupSlug}/${theme.slug}`);
    }
    return (
      <ComingSoonClient
        slug={theme.slug}
        title={theme.name}
        subtitle={theme.subtitle}
        description={theme.description}
        coverImage={theme.coverImage}
        launch={theme.launch}
      />
    );
  }

  const artwork = artworks.find((a) => a.slug === slug);
  if (artwork) {
    if (artwork.status === 'live') {
      redirect(`/artworks/${artwork.slug}`);
    }
    return (
      <ComingSoonClient
        slug={artwork.slug}
        title={artwork.name}
        subtitle={artwork.variationLabel}
        description={artwork.shortDescription}
        coverImage={artwork.media[0]?.url || '/images/gallery-texture.svg'}
        launch={artwork.launch}
      />
    );
  }

  notFound();
}
