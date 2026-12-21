'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { JournalPostRecord } from '@/types/rca';
import { GalleryImage } from '@/components/ui/GalleryImage';

const DEFAULT_CATEGORIES = [
  'All',
  'Behind the Scenes',
  'Artist Stories',
  'Creative Process',
  'Art Care',
  'Projects & Collections',
  'Studio Updates',
];

function isDemoOrTestPost(post: JournalPostRecord): boolean {
  return /\b(test post|demo post|sample post|lorem ipsum|placeholder)\b/i.test(
    `${post.title} ${post.slug} ${post.excerpt}`
  ) || /^(test|demo)\b/i.test(post.title.trim());
}

function mapToFilter(rawCategory?: string | null): string {
  const cat = (rawCategory || '').toLowerCase();
  if (cat.includes('behind')) return 'Behind the Scenes';
  if (cat.includes('artist') || cat.includes('stor')) return 'Artist Stories';
  if (cat.includes('process') || cat.includes('technique') || cat.includes('colour') || cat.includes('color')) return 'Creative Process';
  if (cat.includes('care') || cat.includes('preserv') || cat.includes('collector') || cat.includes('faq')) return 'Art Care';
  if (cat.includes('project') || cat.includes('collection') || cat.includes('collab')) return 'Projects & Collections';
  return 'Studio Updates';
}

export function JournalExplorerClient({ posts }: { posts: JournalPostRecord[] }) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const publicPosts = useMemo(() => posts.filter((p) => !isDemoOrTestPost(p)), [posts]);
  const categories = DEFAULT_CATEGORIES;

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return publicPosts;
    return publicPosts.filter((p) => mapToFilter(p.category) === selectedCategory);
  }, [publicPosts, selectedCategory]);

  return (
    <div className="space-y-10">
      {/* Editorial Category Pills */}
      <div className="flex flex-wrap items-center gap-2.5 border-y border-[var(--rca-border)] py-4">
        {categories.map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`rounded-full border px-4 py-1.5 font-ui text-xs uppercase tracking-[0.14em] transition-all ${
                active
                  ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium shadow-xs'
                  : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-12 text-center space-y-3">
          <p className="font-display text-2xl text-[var(--rca-ink)]">
            No articles in &ldquo;{selectedCategory}&rdquo; yet
          </p>
          <button
            type="button"
            onClick={() => setSelectedCategory('All')}
            className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)] underline"
          >
            View All Essays
          </button>
        </div>
      ) : (
        /* Balanced 3-Column Museum Magazine Card Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="group flex flex-col rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-lg transition-all duration-300"
            >
              <Link
                href={`/journal/${post.slug}`}
                className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-4"
              >
                <GalleryImage
                  src={post.coverImage || '/images/gallery-lotus.svg'}
                  alt={post.coverAlt || post.title}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  className="object-cover gallery-card-media"
                />
              </Link>
              <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                {post.category} · {post.publishedAt}
              </p>
              <h2 className="mt-1.5 font-display text-xl sm:text-2xl text-[var(--rca-ink)] leading-snug line-clamp-2">
                <Link
                  href={`/journal/${post.slug}`}
                  className="hover:text-[var(--rca-gold-text)] transition-colors"
                >
                  {post.title}
                </Link>
              </h2>
              <p className="mt-2 text-sm text-[var(--rca-ink-secondary)] leading-relaxed line-clamp-3 flex-1">
                {post.excerpt}
              </p>
              <Link
                href={`/journal/${post.slug}`}
                className="mt-4 pt-3 border-t border-[var(--rca-border)]/70 inline-flex items-center justify-between font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors"
              >
                <span>Read Essay</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
