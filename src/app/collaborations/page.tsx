import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/firebase/repository';
import { resolveFormFields } from '@/lib/formDefaults';
import { ContactForm } from '@/components/forms/ContactForm';
import { BrandLogosBanner } from '@/components/home/BrandLogosBanner';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Collaborations',
  description:
    'Work with Richa Chandrawanshi Arts on architectural installations, hospitality art, brand campaigns, and corporate workshops.',
  alternates: { canonical: '/collaborations' },
};

export default async function CollaborationsPage() {
  const settings = await getSiteSettings();
  const contactFields = resolveFormFields('contact', settings);

  return (
    <div>
      <section className="py-12 md:py-20 bg-[var(--rca-canvas-warm)] border-b border-[var(--rca-border)]">
        <div className="rca-container max-w-4xl space-y-5">
          <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
            Collaborations
          </p>
          <h1 className="font-display italic text-4xl sm:text-5xl text-[var(--rca-ink)]">
            Work with the studio
          </h1>
          <p className="text-base leading-relaxed text-[var(--rca-ink-secondary)] max-w-2xl">
            Campaigns, commissioned artworks, commercial installations, corporate workshops, and
            creative partnerships tailored to architectural and hospitality spaces.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <a href="#collaborate-form" className="rca-btn-primary rounded-full px-7 py-3 text-xs">
              Collaborate with us
            </a>
            <Link href="/custom-artworks" className="rca-btn-secondary rounded-full px-7 py-3 text-xs">
              Explore custom art
            </Link>
          </div>
        </div>
      </section>

      <BrandLogosBanner logos={settings.brandLogos} heading="Selected Collaborations & Spaces" />

      <section id="collaborate-form" className="py-14 md:py-20 bg-[var(--rca-canvas)]">
        <div className="rca-container max-w-3xl space-y-6">
          <div className="space-y-2">
            <h2 className="font-display italic text-3xl text-[var(--rca-ink)]">
              Collaboration Enquiry
            </h2>
            <p className="text-sm text-[var(--rca-ink-secondary)]">
              Share your company, contact details, project type, brief, and desired timing.
            </p>
          </div>
          <ContactForm formFields={contactFields} />
        </div>
      </section>
    </div>
  );
}
