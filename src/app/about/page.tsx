import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/firebase/repository';
import { BrandLogosBanner } from '@/components/home/BrandLogosBanner';
import { GalleryImage } from '@/components/ui/GalleryImage';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About Richa Chandrawanshi',
  description:
    'Discover the studio story, creative philosophy, achievements, and architectural collaborations of Richa Chandrawanshi Arts.',
  alternates: { canonical: '/about' },
};

export default async function AboutPage() {
  const settings = await getSiteSettings();
  const { about, contact, brandLogos, brandName } = settings;
  const adminName = about.adminName?.trim() || 'Richa Chandrawanshi';
  const adminTitle = about.adminTitle?.trim() || '';
  const rawEyebrow = about.adminSectionEyebrow?.trim() || '';
  const adminEyebrow = /^the artist\s*(?:&|and)\s*studio$/i.test(rawEyebrow) ? '' : rawEyebrow;
  const adminPhotoUrl = about.adminPhotoUrl?.trim() || '/images/gallery-bespoke.svg';

  const isPlaceholder = (text: string) => /\[studio note:|pending studio upload|editable in admin/i.test(text);
  const bioParagraphs = (about.bioParagraphs || []).filter((p) => p && !isPlaceholder(p));
  const achievements = (about.achievements || []).filter((a) => a && !isPlaceholder(a));
  const mediaCoverage = (about.mediaCoverage || []).filter((m) => m.title && !isPlaceholder(`${m.outlet} ${m.title}`));

  return (
    <div>
      <section className="py-14 md:py-24 bg-[var(--rca-canvas-warm)] border-b border-[var(--rca-border)]">
        <div className="rca-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="relative aspect-[4/5] rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-3 shadow-sm">
              <div className="relative h-full w-full overflow-hidden rounded-xl bg-[var(--rca-surface-muted)]">
                <GalleryImage
                  src={adminPhotoUrl}
                  alt={`${adminName} — ${brandName}`}
                  fill
                  sizes="(max-width: 1024px) 100vw, 40vw"
                  className="object-cover"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="space-y-3">
              {adminEyebrow && (
                <p className="font-ui text-[11px] font-medium uppercase tracking-[0.24em] text-[var(--rca-gold-text)] leading-normal">
                  {adminEyebrow}
                </p>
              )}
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] leading-[1.12] tracking-[-0.01em] text-[var(--rca-ink)]">
                {adminName}
              </h1>
              {adminTitle &&
                (!adminEyebrow || adminTitle.toLowerCase() !== adminEyebrow.toLowerCase()) && (
                  <p className="pt-1 flex items-center gap-2.5 text-sm sm:text-base font-normal tracking-[0.02em] text-[var(--rca-ink-muted)] leading-relaxed">
                    <span className="h-px w-6 bg-[var(--rca-gold)] shrink-0" aria-hidden="true" />
                    <span>{adminTitle}</span>
                  </p>
                )}
            </div>
            <div className="space-y-4 text-base leading-relaxed text-[var(--rca-ink-secondary)]">
              {bioParagraphs.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="pt-4 flex flex-wrap gap-4">
              <a
                href={`https://wa.me/${contact.whatsappNumber}?text=${encodeURIComponent(
                  'Hello Richa, I would like to discuss a studio collaboration.'
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`WhatsApp (${contact.whatsappDisplay})`}
                className="rca-btn-primary px-7 py-3.5 text-xs"
              >
                WhatsApp
              </a>
              <Link
                href="/order-request?type=consultation"
                className="rca-btn-secondary px-7 py-3.5 text-xs"
              >
                Commission Consultation
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20 bg-[var(--rca-canvas)]">
        <div className="rca-container grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="space-y-5">
            <h2 className="font-display text-3xl text-[var(--rca-ink)]">Studio Milestones</h2>
            <ul className="space-y-3 border-t border-[var(--rca-border)] pt-5">
              {achievements.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 text-sm text-[var(--rca-ink-secondary)]"
                >
                  <span className="mt-2 h-1.5 w-1.5 rounded-full bg-[var(--rca-gold)] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {mediaCoverage.length > 0 && (
          <div className="space-y-5">
            <h2 className="font-display text-3xl text-[var(--rca-ink)]">Media &amp; Features</h2>
            <div className="divide-y divide-[var(--rca-border)] border-t border-[var(--rca-border)]">
              {mediaCoverage.map((item, idx) => (
                <div key={idx} className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                      {item.outlet}
                    </p>
                    <p className="font-display text-xl text-[var(--rca-ink)]">{item.title}</p>
                  </div>
                  <span className="text-xs text-[var(--rca-ink-muted)]">{item.year}</span>
                </div>
              ))}
            </div>
            <div className="pt-4 text-sm text-[var(--rca-ink-secondary)]">
              Follow studio work on Instagram:{' '}
              <a
                href={contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="underline text-[var(--rca-ink)]"
              >
                {contact.instagramHandle}
              </a>
            </div>
          </div>
          )}
        </div>
      </section>

      <BrandLogosBanner logos={brandLogos} />

      <section className="py-12 md:py-16 bg-[var(--rca-canvas)] border-b border-[var(--rca-border)]">
        <div className="rca-container text-center max-w-2xl space-y-4">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            Brand &amp; Architectural Collaborations
          </p>
          <h2 className="font-display text-3xl text-[var(--rca-ink)]">
            Designing a Residence, Hotel, or Brand Installation?
          </h2>
          <p className="text-sm text-[var(--rca-ink-secondary)]">
            Partner with Richa Chandrawanshi Arts for bespoke murals, sculptural lighting, and curated creative showcases.
          </p>
          <div className="pt-2">
            <Link
              href="/collaborations"
              className="rca-btn-primary rounded-full px-8 py-3.5 text-xs"
            >
              Collaborate with us
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
