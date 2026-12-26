import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { SiteSettingsHome } from '@/types/rca';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { Reveal } from '@/components/ui/Reveal';

export function ArtistSpotlight({ settings }: { settings: SiteSettingsHome }) {
  const { about, brandName } = settings;
  const adminName = about.adminName?.trim() || 'Richa Chandrawanshi';
  const adminFirstName = adminName.split(/\s+/)[0] || 'Richa';
  const adminTitle = about.adminTitle?.trim() || 'Founder & Visual Artist';
  const rawEyebrow = about.adminSectionEyebrow?.trim() || '';
  const adminEyebrow = /^the artist\s*(?:&|and)\s*studio$/i.test(rawEyebrow) ? '' : rawEyebrow;
  const adminPhotoUrl = about.adminPhotoUrl?.trim() || '/api/media/drive/19spTCTiJO7V8yz7qv59dLPCW5S8sdJ_f';
  const leadParagraph =
    about.bioParagraphs?.[0] ||
    'Creating tactile resin, mixed-media, and luminous spatial artworks designed to harmonize with contemporary living spaces.';
  const highlights = (about.achievements || []).filter(Boolean).slice(0, 3);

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
                <div className="group mx-auto max-w-xs sm:max-w-sm">
                  <div className="relative aspect-[4/5] w-full overflow-hidden rounded-2xl bg-[#181715] shadow-[0_16px_40px_rgba(0,0,0,0.14)]">
                    <GalleryImage
                      src={adminPhotoUrl}
                      alt={`${adminName} — ${brandName}`}
                      fill
                      sizes="(max-width: 1024px) 80vw, 340px"
                      className="object-cover transition-transform duration-700 group-hover:scale-[1.02]"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-8 space-y-4 sm:space-y-5">
                {adminEyebrow && (
                  <div className="inline-flex items-center gap-2 rounded-full border border-[#2C2923] bg-[#141413] px-3.5 py-1.5">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#DFC072]" aria-hidden="true" />
                    <span className="font-ui text-[10px] uppercase tracking-[0.2em] text-[#DFC072]">
                      {adminEyebrow}
                    </span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-medium text-[var(--rca-ink)] leading-[1.12] tracking-[-0.01em]">
                    {adminName}
                  </h2>
                  {adminTitle &&
                    (!adminEyebrow || adminTitle.toLowerCase() !== adminEyebrow.toLowerCase()) && (
                      <div className="flex items-center gap-2.5 pt-0.5">
                        <span className="h-px w-6 bg-[var(--rca-gold)] shrink-0" aria-hidden="true" />
                        <p className="text-sm sm:text-base font-normal tracking-[0.02em] text-[var(--rca-ink-muted)] leading-relaxed">
                          {adminTitle}
                        </p>
                      </div>
                    )}
                </div>

                <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)] line-clamp-4 max-w-2xl">
                  {leadParagraph}
                </p>

                {highlights.length > 0 && (
                  <p className="text-xs text-[var(--rca-ink-muted)] pt-0.5">
                    {highlights.join(' · ')}
                  </p>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-3.5">
                  <Link
                    href="/about"
                    className="rca-btn-primary rounded-full px-6 py-3 text-xs"
                  >
                    <span>Explore About {adminFirstName}</span>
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
