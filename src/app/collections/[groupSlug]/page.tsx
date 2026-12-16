import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { GroupCatalogueClient } from '@/components/catalogue/GroupCatalogueClient';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ groupSlug: string }>;
}): Promise<Metadata> {
  const { groupSlug } = await params;
  const { groups } = await getAllCatalogueData(false);
  const group = groups.find((g) => g.slug === groupSlug);
  if (!group) return { title: 'Collection Not Found' };

  return {
    title: group.seo?.title || group.name,
    description: group.seo?.description || group.description,
    alternates: { canonical: `/collections/${group.slug}` },
  };
}

export default async function GroupPage({
  params,
}: {
  params: Promise<{ groupSlug: string }>;
}) {
  const { groupSlug } = await params;
  const { groups, themes, artworks, sizes, customCategories, subtypes } = await getAllCatalogueData(false);

  const group = groups.find((g) => g.slug === groupSlug);
  if (!group) notFound();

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
    />
  );
}
