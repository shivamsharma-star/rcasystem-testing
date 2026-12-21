import React from 'react';
import type { Metadata } from 'next';
import { getJournalPosts, getSiteSettings } from '@/lib/firebase/repository';
import { JournalExplorerClient } from '@/components/journal/JournalExplorerClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Journal',
  description: 'Studio essays, material notes, and collector guides from Richa Chandrawanshi Arts.',
  alternates: { canonical: '/journal' },
};

export default async function JournalListPage() {
  const [posts, settings] = await Promise.all([getJournalPosts(false), getSiteSettings()]);
  const pageTitle = 'The Studio Journal';
  const pageSubtitle =
    settings.journalPageSubtitle?.trim() ||
    'Reflections on material craft, studio process, caring for resin art, and stories behind our collections.';

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas)]">
      <div className="rca-container space-y-10">
        <div className="max-w-2xl space-y-3">
          <h1 className="font-display italic text-4xl sm:text-5xl text-[var(--rca-ink)]">
            {pageTitle}
          </h1>
          <p className="text-base text-[var(--rca-ink-secondary)]">
            {pageSubtitle}
          </p>
        </div>

        <JournalExplorerClient posts={posts} />
      </div>
    </div>
  );
}
