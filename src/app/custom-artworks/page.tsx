import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { getAllCatalogueData, getSiteSettings } from '@/lib/firebase/repository';
import {
  DEFAULT_CUSTOM_ARTWORK_CARDS,
  resolveCustomCategoryImage,
} from '@/lib/customArtworkDefaults';
import { GalleryImage } from '@/components/ui/GalleryImage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Custom Artworks & Commissions',
  description:
    'Bespoke commissions & site-specific art — collaborating with homeowners, architects, and interior designers to craft one-of-a-kind works tailored to your space.',
  alternates: { canonical: '/custom-artworks' },
};

export default async function CustomArtworksPage() {
  const [{ customCategories, artworks }, siteSettings] = await Promise.all([
    getAllCatalogueData(false),
    getSiteSettings(),
  ]);

  const useHardcoded = siteSettings.useHardcodedCustomArtworks === true;
  const firebaseCards = customCategories
    .filter(
      (c) =>
        (c.status === 'live' || c.status === 'coming_soon') &&
        c.showOnCustomPage !== false
    )
    .sort((a, b) => a.order - b.order);

  // Default: Firebase data; fall back to built-in 6 cards only when Hardcoded mode is ON or DB is empty
  const activeCards = useHardcoded
    ? DEFAULT_CUSTOM_ARTWORK_CARDS
    : firebaseCards.length > 0
    ? firebaseCards
    : DEFAULT_CUSTOM_ARTWORK_CARDS;

  return (
    <div className="bg-[var(--rca-canvas)] py-14 md:py-24">
      <div className="rca-container space-y-16">
        {/* Editorial Museum Intro */}
        <header className="max-w-3xl space-y-4">
          <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)]">
            Bespoke Commissions &amp; Site-Specific Art
          </p>
          <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl text-[var(--rca-ink)] leading-[1.06]">
            Custom Artworks
          </h1>
          <p className="text-base sm:text-lg leading-relaxed text-[var(--rca-ink-secondary)]">
            Collaborating with homeowners, architects, and interior designers to craft one-of-a-kind
            works tailored to your space. Every commission is proportioned strictly in inches and
            crafted with layered resin pigments, mineral textures, and archival finishes.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <Link
              href="/order-request?type=consultation"
              className="rca-btn-primary rounded-full px-7 py-3.5 text-xs"
            >
              <span>Request Consultation</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/artworks"
              className="rca-btn-secondary rounded-full px-7 py-3.5 text-xs"
            >
              Explore Ready Series
            </Link>
          </div>
        </header>

        {/* Commission Disciplines Grid */}
        <section aria-label="Commission Disciplines">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {activeCards.map((card, idx) => {
              const { url: imgUrl, alt: imgAlt } = resolveCustomCategoryImage(card, artworks);
              const enquireHref = `/order-request?type=consultation&artwork=${encodeURIComponent(
                card.title
              )}`;
              const exploreHref =
                card.exploreHref?.trim() ||
                (card.groupSlug ? `/collections/${card.groupSlug}` : enquireHref);
              const numberLabel = String(idx + 1).padStart(2, '0');

              return (
                <article
                  key={card.id}
                  className="group rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <Link
                      href={exploreHref}
                      className="block relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-5"
                    >
                      <GalleryImage
                        src={imgUrl}
                        alt={imgAlt}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover gallery-card-media"
                      />
                    </Link>
                    <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)] mb-1">
                      {numberLabel} · Commission Discipline
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[var(--rca-ink-secondary)]">
                      {card.subtitle || card.description}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[var(--rca-border)] flex items-center justify-between">
                    <Link
                      href={enquireHref}
                      className="inline-flex items-center gap-2 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors"
                    >
                      <span>Enquire →</span>
                    </Link>
                    <Link
                      href={exploreHref}
                      className="text-xs text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] underline underline-offset-4"
                    >
                      Explore Works
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
