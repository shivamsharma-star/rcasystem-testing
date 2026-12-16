'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronRight, Maximize2, X } from 'lucide-react';
import type {
  ArtworkRecord,
  GroupRecord,
  MasterSize,
  SubtypeRecord,
  ThemeRecord,
} from '@/types/rca';
import { trackEvent } from '@/lib/analytics';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { ArtworkCard } from './ArtworkCard';
import { FavoriteButton } from './FavoriteButton';

interface ArtworkDetailClientProps {
  artwork: ArtworkRecord;
  group?: GroupRecord;
  theme?: ThemeRecord;
  subtype?: SubtypeRecord;
  sizes: MasterSize[];
  relatedArtworks: ArtworkRecord[];
  themesMap: Record<string, ThemeRecord>;
}

export function ArtworkDetailClient({
  artwork,
  group,
  theme,
  subtype,
  sizes,
  relatedArtworks,
  themesMap,
}: ArtworkDetailClientProps) {
  const [activeMediaIdx, setActiveMediaIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(
    artwork.variants[0]?.id || 'custom'
  );

  const sizeMap = useMemo(() => new Map(sizes.map((s) => [s.id, s])), [sizes]);
  const selectedVariant = artwork.variants.find((v) => v.id === selectedVariantId);
  const activeMedia = artwork.media[activeMediaIdx] || artwork.media[0];

  const resolveVariantSizeLabel = (variantId?: string) => {
    const v = artwork.variants.find((item) => item.id === variantId);
    if (!v) return 'Custom / To be confirmed with studio';
    if (v.sizeInches) return `${v.name} (${v.sizeInches})`;
    const master = v.sizeId ? sizeMap.get(v.sizeId) : undefined;
    if (master?.dimensionsInches) return `${v.name} (${master.dimensionsInches})`;
    return `${v.name} (Inches TBD with studio)`;
  };

  const enquireHref = `/order-request?artwork=${encodeURIComponent(
    artwork.slug
  )}&variant=${encodeURIComponent(selectedVariantId)}&type=${
    artwork.defaultAction === 'consultation' ? 'consultation' : 'order_request'
  }`;

  const kindLabel: Record<string, string> = {
    primary: 'Gallery View',
    closeup: 'Close-Up Detail',
    mockup: 'Room Mockup',
    video: 'Studio Video',
  };

  return (
    <div className="py-10 md:py-16">
      <div className="rca-container">
        {/* Breadcrumb */}
        <nav
          aria-label="Breadcrumb"
          className="mb-8 flex flex-wrap items-center gap-2 text-xs text-[var(--rca-ink-muted)] font-ui uppercase tracking-[0.14em]"
        >
          <Link href="/" className="hover:text-[var(--rca-ink)]">Home</Link>
          {group && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <Link href={`/collections/${group.slug}`} className="hover:text-[var(--rca-ink)]">
                {group.name}
              </Link>
            </>
          )}
          {group && theme && (
            <>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <Link
                href={`/collections/${group.slug}/${theme.slug}`}
                className="hover:text-[var(--rca-ink)]"
              >
                {theme.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[var(--rca-ink)]">{artwork.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Media Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="relative w-full min-h-[340px] sm:min-h-[440px] rounded-2xl bg-[var(--rca-canvas-warm)] border border-[var(--rca-border)] shadow-xs overflow-hidden flex items-center justify-center">
              {activeMedia?.kind === 'video' ? (
                <video
                  src={resolveMediaUrl(activeMedia.url)}
                  controls
                  playsInline
                  className="block w-full max-h-[760px] h-auto object-contain bg-black"
                />
              ) : (
                activeMedia && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={resolveMediaUrl(activeMedia.url)}
                    alt={activeMedia.alt || artwork.name}
                    className="block w-full h-auto max-h-[760px] object-contain"
                  />
                )
              )}

              {activeMedia && activeMedia.kind !== 'video' && (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom artwork image"
                  className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-lg border border-[var(--rca-border-strong)] bg-[var(--rca-card)]/95 px-3 py-1.5 font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] backdrop-blur-sm"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Zoom</span>
                </button>
              )}

              {activeMedia && (
                <span className="absolute left-4 top-4 rounded-md border border-[var(--rca-border)] bg-[var(--rca-card)]/90 px-3 py-1 font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink)] backdrop-blur-sm">
                  {kindLabel[activeMedia.kind] || 'Gallery View'}
                </span>
              )}
            </div>

            {artwork.media.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {artwork.media.map((m, idx) => (
                  <button
                    key={`${m.url}-${idx}`}
                    type="button"
                    onClick={() => setActiveMediaIdx(idx)}
                    aria-label={`View ${kindLabel[m.kind] || `image ${idx + 1}`}`}
                    className={`relative aspect-square overflow-hidden rounded-xl border bg-[var(--rca-canvas-warm)] transition-all ${
                      idx === activeMediaIdx
                        ? 'border-[var(--rca-gold)] ring-2 ring-[var(--rca-gold)]/50'
                        : 'border-[var(--rca-border)] opacity-75 hover:opacity-100'
                    }`}
                  >
                    {m.kind === 'video' ? (
                      <video
                        src={resolveMediaUrl(m.url)}
                        muted
                        playsInline
                        className="h-full w-full object-contain bg-black"
                      />
                    ) : (
                      <Image
                        src={resolveMediaUrl(m.url)}
                        alt={m.alt}
                        fill
                        unoptimized={
                          /^https?:\/\//i.test(resolveMediaUrl(m.url)) ||
                          resolveMediaUrl(m.url).startsWith('/api/media/')
                        }
                        sizes="120px"
                        className="object-contain p-1"
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Collector Details & Variant Selector (Sticky 40% Panel) */}
          <div className="lg:col-span-5 lg:sticky lg:top-28 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                {theme && (
                  <span className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                    {theme.name}
                    {(subtype?.name || artwork.subtypeName)
                      ? ` • ${subtype?.name || artwork.subtypeName}`
                      : ''}
                  </span>
                )}
                {group && !theme && (
                  <span className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                    {group.name}
                  </span>
                )}
              </div>
              <div className="flex items-start justify-between gap-3">
                <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)] leading-tight">
                  {artwork.name}
                </h1>
                {artwork.status !== 'coming_soon' && (
                  <FavoriteButton artworkId={artwork.id} className="mt-1 shrink-0 h-10 w-10" />
                )}
              </div>
              {artwork.variationLabel && artwork.variationLabel !== (subtype?.name || artwork.subtypeName) && (
                <p className="mt-2 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  {artwork.variationLabel}
                </p>
              )}
            </div>

            <div className="border-y border-[var(--rca-border)] py-4 flex items-center justify-between">
              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Valuation
                </p>
                <p className="mt-0.5 text-base font-medium text-[var(--rca-ink)]">
                  {artwork.showPrice && selectedVariant?.priceInr != null
                    ? `₹${selectedVariant.priceInr.toLocaleString('en-IN')}`
                    : 'Available on Studio Enquiry'}
                </p>
              </div>
              <div className="text-right">
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Availability
                </p>
                <p className="mt-0.5 text-sm text-[var(--rca-ink)] capitalize">
                  {(selectedVariant?.availability || 'made_to_order').replace(/_/g, ' ')}
                </p>
              </div>
            </div>

            <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)]">
              {artwork.essay || artwork.shortDescription}
            </p>

            {/* Size / Variant Selector Pills (INCHES ONLY) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)]">
                  Dimensions (Inches Only)
                </span>
                <span className="text-[11px] text-[var(--rca-ink-muted)]">
                  No cm / mm / px
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {artwork.variants.map((v) => {
                  const isActive = selectedVariantId === v.id;
                  const label = resolveVariantSizeLabel(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`rounded-lg border px-4 py-2.5 text-xs font-medium transition-all ${
                        isActive
                          ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] shadow-xs'
                          : 'border-[var(--rca-border-strong)] bg-white text-[var(--rca-ink)] hover:border-[var(--rca-gold)]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedVariantId('custom')}
                  className={`rounded-lg border px-4 py-2.5 text-xs font-medium transition-all ${
                    selectedVariantId === 'custom'
                      ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] shadow-xs'
                      : 'border-[var(--rca-border-strong)] bg-white text-[var(--rca-ink)] hover:border-[var(--rca-gold)]'
                  }`}
                >
                  Custom Size (Inches)
                </button>
              </div>
            </div>

            <dl className="space-y-3 border-t border-[var(--rca-border)] pt-5 text-sm">
              {(group || theme || subtype || artwork.subtypeName) && (
                <div className="grid grid-cols-2 gap-3 pb-2 border-b border-[var(--rca-border)]/60">
                  {group && (
                    <div>
                      <dt className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                        Catalogue Type
                      </dt>
                      <dd className="mt-0.5 text-[var(--rca-ink)] font-medium">{group.name}</dd>
                    </div>
                  )}
                  {(subtype?.name || artwork.subtypeName) && (
                    <div>
                      <dt className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                        Subtype / Edition
                      </dt>
                      <dd className="mt-0.5 text-[var(--rca-gold-text)] font-medium">
                        {subtype?.name || artwork.subtypeName}
                      </dd>
                    </div>
                  )}
                </div>
              )}
              <div>
                <dt className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Material &amp; Finish
                </dt>
                <dd className="mt-1 text-[var(--rca-ink-secondary)]">{artwork.materialFinish}</dd>
              </div>
              <div>
                <dt className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Lead Time &amp; Delivery
                </dt>
                <dd className="mt-1 text-[var(--rca-ink-secondary)]">
                  Standard delivery timeline is 8-10 weeks. Shipping and packaging cost is extra.
                </dd>
              </div>
            </dl>

            <div className="pt-2 space-y-3">
              <Link
                href={enquireHref}
                onClick={() =>
                  trackEvent('enquire_click', {
                    artwork_slug: artwork.slug,
                    variant_id: selectedVariantId,
                    action_type: artwork.defaultAction,
                  })
                }
                className="rca-btn-primary rounded-full w-full px-7 py-4 text-xs"
              >
                {artwork.defaultAction === 'consultation'
                  ? 'ENQUIRE FOR CONSULTATION'
                  : 'ENQUIRE ABOUT THIS ARTWORK'}
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <Link
                  href={group && theme ? `/collections/${group.slug}/${theme.slug}` : '/artworks'}
                  className="text-[var(--rca-ink-secondary)] hover:text-[var(--rca-gold-text)] underline underline-offset-4"
                >
                  ← Back to {theme ? `${theme.name} Theme` : 'Artworks'}
                </Link>
                <span className="text-[var(--rca-ink-muted)]">
                  Payment link shared after studio confirmation
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Works (Cross-links across Lotus Pond / Ocean / etc.) */}
        {relatedArtworks.length > 0 && (
          <section className="mt-20 pt-14 border-t border-[var(--rca-border)]">
            <div className="mb-10">
              <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)] mb-2">
                Dialogue Across Mediums
              </p>
              <h2 className="font-display text-3xl text-[var(--rca-ink)]">Related Works</h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {relatedArtworks.map((rel) => (
                <ArtworkCard
                  key={rel.id}
                  artwork={rel}
                  theme={themesMap[rel.themeId]}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Lightbox Zoom Modal */}
      {zoomOpen && activeMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Zoomed view of ${artwork.name}`}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-10"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close zoom view"
            className="absolute right-6 top-6 border border-white/30 bg-black/50 p-2 text-white hover:border-white"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="relative w-full max-w-4xl h-[82vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={resolveMediaUrl(activeMedia.url)}
              alt={activeMedia.alt || artwork.name}
              fill
              unoptimized={
                /^https?:\/\//i.test(resolveMediaUrl(activeMedia.url)) ||
                resolveMediaUrl(activeMedia.url).startsWith('/api/media/')
              }
              sizes="100vw"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
