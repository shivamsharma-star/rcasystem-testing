import React from 'react';
import type { Metadata } from 'next';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { GroupCatalogueClient } from '@/components/catalogue/GroupCatalogueClient';
import type { GroupRecord } from '@/types/rca';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Artworks Catalogue',
  description:
    'Explore original resin and mixed-media artworks across Lotus Pond, Ocean, Divine, sculptural lighting, and spatial series by Richa Chandrawanshi Arts.',
  alternates: { canonical: '/artworks' },
};

export default async function AllArtworksPage() {
  const { groups, themes, artworks, sizes, customCategories, subtypes } =
    await getAllCatalogueData(false);

  const primaryArtGroup: GroupRecord = groups.find((g) => g.slug === 'artworks') || {
    id: 'grp_all_artworks',
    name: 'Artworks',
    slug: 'artworks',
    description:
      'Original handcrafted resin and mixed-media works curated by series — Lotus Pond, Ocean, Divine, and spatial commissions. Dimensions strictly crafted in inches.',
    order: 0,
    heroImage: '/images/gallery-hero.svg',
    status: 'live',
    defaultAction: 'enquiry',
  };

  return (
    <GroupCatalogueClient
      group={primaryArtGroup}
      themes={themes}
      subtypes={subtypes}
      artworks={artworks}
      sizes={sizes}
      customCategories={customCategories}
    />
  );
}
