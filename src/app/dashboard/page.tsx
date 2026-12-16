import React from 'react';
import type { Metadata } from 'next';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { UserDashboardClient } from '@/components/dashboard/UserDashboardClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Collector Dashboard',
  robots: { index: false, follow: false },
};

export default async function DashboardPage() {
  const { artworks, themes } = await getAllCatalogueData(false);
  const themesMap = Object.fromEntries(themes.map((t) => [t.id, t]));

  return <UserDashboardClient allArtworks={artworks} themesMap={themesMap} />;
}
