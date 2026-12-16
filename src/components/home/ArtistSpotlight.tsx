import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { SiteSettingsHome } from '@/types/rca';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { Reveal } from '@/components/ui/Reveal';

export function ArtistSpotlight({ settings }: { settings: SiteSettingsHome }) {
  const { about, brandName } = settings;
  const adminName = about.adminName?.trim() || 'Richa Chandrawanshi';
  const adminTitle = about.adminTitle?.trim() || 'Founder & Visual Artist';
  const adminEyebrow = about.adminSectionEyebrow?.trim() || 'The Artist & Studio';
  const adminPhotoUrl = about.adminPhotoUrl?.trim() || '/images/gallery-bespoke.svg';
  const leadParagraph =
    about.bioParagraphs?.[0] ||
    'Creating tactile resin, mixed-media, and luminous spatial artworks designed to harmonize with contemporary living spaces.';

  return (
    <section
      aria-label="About the Artist"
      className="py-14 md:py-20 bg-[var(--rca-canvas)] border-b border-[var(--rca-border)]"
    >
      <div className="rca-container">
        <Reveal>
          <div className="rounded-3xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-6 sm:p-10 lg:p-12 shadow-xs">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              <div className="lg:col-span-4">
                <div className="mx-auto max-w-xs sm:max-w-sm rounded-2xl border border-[var(--rca-gold)]/35 bg-[var(--rca-card)] p-2.5 shadow-sm">
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-[var(--rca-surface-muted)]">
                    <GalleryImage
                      src={adminPhotoUrl}
                      alt={`${adminName} — ${brandName}`}
                      fill
                      sizes="(max-width: 1024px) 80vw, 320px"
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4 sm:space-y-5">
                <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
                  {adminEyebrow}
                </p>
                <div>
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)] leading-tight">
                    {adminName}
                  </h2>
                  {adminTitle && (
                    <p className="mt-1 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                      {adminTitle}
                    </p>
                  )}
                </div>

                <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)] line-clamp-4 max-w-2xl">
                  {leadParagraph}
                </p>

                <div className="pt-2 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/about"
                    className="rca-btn-primary rounded-full px-6 py-3 text-xs"
                  >
                    <span>Explore About Richa</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/order-request?type=consultation"
                    className="rca-btn-secondary rounded-full px-6 py-3 text-xs"
                  >
                    Commission Consultation
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
