import React from 'react';
import Link from 'next/link';
import type { ArtworkRecord, GroupRecord, SubtypeRecord, ThemeRecord } from '@/types/rca';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { FavoriteButton } from './FavoriteButton';

interface ArtworkCardProps {
  artwork: ArtworkRecord;
  theme?: ThemeRecord;
  group?: GroupRecord;
  subtype?: SubtypeRecord;
}

export function ArtworkCard({ artwork, theme, group, subtype }: ArtworkCardProps) {
  const isComingSoon = artwork.status === 'coming_soon';
  const href = isComingSoon
    ? `/coming-soon/${artwork.themeSlug || artwork.slug}`
    : `/artworks/${artwork.slug}`;
  const cover = artwork.media[0] || {
    url: '/images/gallery-hero.svg',
    alt: artwork.name,
  };
  const resolvedSubtype = subtype?.name || artwork.subtypeName || null;

  return (
    <article className="group relative flex flex-col rounded-2xl border border-[var(--rca-border)]/80 hover:border-[var(--rca-gold)]/75 bg-[var(--rca-card)] p-3.5 shadow-xs transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_22px_48px_rgba(0,0,0,0.1)]">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 h-[2px] bg-[var(--rca-gold)] scale-x-0 group-hover:scale-x-100 origin-left transition-transform duration-300"
      />
      <Link
        href={href}
        className="block relative aspect-[4/5] overflow-hidden rounded-xl bg-[var(--rca-canvas-warm)] border border-[var(--rca-border)] p-2"
      >
        <div className="relative h-full w-full overflow-hidden rounded-lg bg-[var(--rca-surface-muted)]">
          <GalleryImage
            src={cover.url}
            alt={cover.alt || artwork.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover gallery-card-media"
          />
        </div>
        {isComingSoon ? (
          <span className="absolute left-4 top-4 bg-[#111111]/90 px-3 py-1 font-ui text-[10px] uppercase tracking-[0.18em] text-[#DFC072]">
            {artwork.launch.ribbon || 'Coming Soon'}
          </span>
        ) : (
          resolvedSubtype && (
            <span className="absolute left-4 top-4 border border-[#DFC072]/40 bg-[#111111]/88 backdrop-blur-sm px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.16em] text-[#DFC072]">
              {resolvedSubtype}
            </span>
          )
        )}
        {!isComingSoon && (
          <FavoriteButton artworkId={artwork.id} className="absolute right-4 top-4 z-10" />
        )}
      </Link>

      <div className="pt-4 px-1 flex flex-col flex-1 justify-between gap-2">
        <div>
          {(group || theme) && (
            <div className="flex flex-wrap items-center gap-1.5 font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)] mb-1">
              {group && <span>{group.name}</span>}
              {group && theme && <span className="text-[var(--rca-ink-muted)]">/</span>}
              {theme && <span>{theme.name}</span>}
            </div>
          )}
          <h3 translate="no" className="font-display italic text-2xl text-[var(--rca-ink)] leading-snug">
            <Link href={href} className="hover:text-[var(--rca-gold-text)] transition-colors">
              {artwork.name}
            </Link>
          </h3>
          {(resolvedSubtype || artwork.variationLabel) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {resolvedSubtype && (
                <span className="inline-block border border-[var(--rca-gold)]/45 bg-[var(--rca-gold-tint)]/40 px-2 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                  {resolvedSubtype}
                </span>
              )}
              {artwork.variationLabel && artwork.variationLabel !== resolvedSubtype && (
                <span className="text-xs text-[var(--rca-ink-muted)]">
                  {artwork.variationLabel}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pt-2 mt-1 border-t border-[var(--rca-border)]/70 flex items-center justify-between text-xs">
          <span className="text-[var(--rca-ink-secondary)]">
            {isComingSoon
              ? 'Preview & Notify List'
              : artwork.showPrice && artwork.variants[0]?.priceInr
              ? `From ₹${artwork.variants[0].priceInr.toLocaleString('en-IN')}`
              : 'Price on request'}
          </span>
          <Link
            href={href}
            className="font-ui uppercase tracking-[0.16em] text-[11px] text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors"
          >
            {isComingSoon ? 'Preview →' : 'View Piece →'}
          </Link>
        </div>
      </div>
    </article>
  );
}
