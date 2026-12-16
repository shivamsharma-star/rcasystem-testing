import React from 'react';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { GroupCatalogueClient } from '@/components/catalogue/GroupCatalogueClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ groupSlug: string; themeSlug: string }>;
}): Promise<Metadata> {
  const { groupSlug, themeSlug } = await params;
  const { groups, themes } = await getAllCatalogueData(false);
  const group = groups.find((g) => g.slug === groupSlug);
  const theme = themes.find((t) => t.slug === themeSlug);
  if (!group || !theme) return { title: 'Theme Not Found' };

  return {
    title: theme.seo?.title || `${theme.name} · ${group.name}`,
    description: theme.seo?.description || theme.description,
    alternates: { canonical: `/collections/${group.slug}/${theme.slug}` },
  };
}

export default async function ThemePage({
  params,
}: {
  params: Promise<{ groupSlug: string; themeSlug: string }>;
}) {
  const { groupSlug, themeSlug } = await params;
  const { groups, themes, artworks, sizes, customCategories, subtypes } = await getAllCatalogueData(false);

  const group = groups.find((g) => g.slug === groupSlug);
  const theme = themes.find((t) => t.slug === themeSlug);
  if (!group || !theme) notFound();

  if (theme.status === 'coming_soon') {
    redirect(`/coming-soon/${theme.slug}`);
  }

  const groupThemes = themes.filter((t) => t.groupSlug === group.slug || t.groupId === group.id);
  const groupArtworks = artworks.filter(
    (a) => a.placements.includes(group.slug) || a.primaryGroupId === group.id
  );
  const groupCustomCategories = customCategories.filter((c) => c.groupSlug === group.slug);

  return (
    <GroupCatalogueClient
      group={group}
      themes={groupThemes}
      subtypes={subtypes}
      artworks={groupArtworks}
      sizes={sizes}
      customCategories={groupCustomCategories}
      initialThemeSlug={theme.slug}
    />
  );
}
