import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowRight } from 'lucide-react';
import { getAllCatalogueData } from '@/lib/firebase/repository';
import { GalleryImage } from '@/components/ui/GalleryImage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Custom Artworks & Commissions',
  description:
    'Bespoke commissions & site-specific art — collaborating with homeowners, architects, and interior designers to craft one-of-a-kind works tailored to your space.',
  alternates: { canonical: '/custom-artworks' },
};

const ARCHITECTURAL_CARDS = [
  {
    id: 'custom-wall-art',
    title: 'Custom Wall Art',
    subtitle: 'Bespoke themes and commissions',
    imageUrl: '/images/gallery-lotus.svg',
    href: '/order-request?type=consultation&artwork=Custom%20Wall%20Art',
    groupSlug: 'bespoke-art',
  },
  {
    id: 'functional-art',
    title: 'Functional Art',
    subtitle: 'Tables, mirrors and furniture',
    imageUrl: '/images/gallery-functional.svg',
    href: '/collections/functional-art',
    groupSlug: 'functional-art',
  },
  {
    id: 'installations',
    title: 'Installations',
    subtitle: 'Floors, bars, walls and commercial spaces',
    imageUrl: '/images/gallery-bespoke.svg',
    href: '/collections/art-installations',
    groupSlug: 'art-installations',
  },
  {
    id: 'floral-preservation',
    title: 'Floral Preservation',
    subtitle: 'Wedding flowers, bouquets and varmalas',
    imageUrl: '/images/gallery-room-lotus.svg',
    href: '/order-request?type=consultation&artwork=Floral%20Preservation',
    groupSlug: 'bespoke-art',
  },
  {
    id: 'memory-preservation',
    title: 'Memory Preservation',
    subtitle: 'Personal keepsakes and special moments',
    imageUrl: '/images/gallery-hero.svg',
    href: '/order-request?type=consultation&artwork=Memory%20Preservation',
    groupSlug: 'bespoke-art',
  },
  {
    id: 'bespoke-projects',
    title: 'Bespoke Projects',
    subtitle: 'Other residential and commercial work',
    imageUrl: '/images/gallery-lighting.svg',
    href: '/order-request?type=consultation&artwork=Bespoke%20Architectural%20Project',
    groupSlug: 'bespoke-art',
  },
];

export default async function CustomArtworksPage() {
  const { customCategories } = await getAllCatalogueData(false);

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

        {/* 6-Card Architectural Grid (2 rows x 3 columns) */}
        <section aria-label="Commission Disciplines">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {ARCHITECTURAL_CARDS.map((card, idx) => {
              const matchedCategory = customCategories.find((c) =>
                c.title.toLowerCase().includes(card.title.split(' ')[0].toLowerCase())
              );
              const imgUrl = matchedCategory?.gallery?.[0]?.url || card.imageUrl;

              return (
                <article
                  key={card.id}
                  className="group rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-lg transition-all duration-300 flex flex-col justify-between"
                >
                  <div>
                    <Link
                      href={card.href}
                      className="block relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-5"
                    >
                      <GalleryImage
                        src={imgUrl}
                        alt={card.title}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover gallery-card-media"
                      />
                    </Link>
                    <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)] mb-1">
                      0{idx + 1} · Commission Discipline
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-sm text-[var(--rca-ink-secondary)]">
                      {card.subtitle}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-[var(--rca-border)] flex items-center justify-between">
                    <Link
                      href={`/order-request?type=consultation&artwork=${encodeURIComponent(card.title)}`}
                      className="inline-flex items-center gap-2 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors"
                    >
                      <span>Enquire →</span>
                    </Link>
                    <Link
                      href={card.href}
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
