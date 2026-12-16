import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/firebase/repository';
import { resolveFormFields } from '@/lib/formDefaults';
import { ContactForm } from '@/components/forms/ContactForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Connect with Richa Chandrawanshi Arts for bespoke commissions, installations, press, and workshop enquiries.',
  alternates: { canonical: '/contact' },
};

export default async function ContactPage() {
  const settings = await getSiteSettings();
  const { contact } = settings;
  const formFields = resolveFormFields('contact', settings);

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            Studio Concierge
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">
            Connect With the Studio
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)]">
            For bespoke art consultations, architect collaborations, private workshops, or order
            follow-ups, reach us directly via WhatsApp, email, or the form.
          </p>

          <div className="border-t border-[var(--rca-border)] pt-6 space-y-4 text-sm">
            <div>
              <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                Studio Email
              </p>
              <a href={`mailto:${contact.email}`} className="text-[var(--rca-ink)] underline underline-offset-4">
                {contact.email}
              </a>
            </div>
            <div>
              <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                WhatsApp Studio Line
              </p>
              <a
                href={`https://wa.me/${contact.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--rca-ink)] underline underline-offset-4"
              >
                {contact.whatsappDisplay}
              </a>
            </div>
            <div>
              <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                Instagram
              </p>
              <a
                href={contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--rca-ink)] underline underline-offset-4"
              >
                {contact.instagramHandle}
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <ContactForm formFields={formFields} />
        </div>
      </div>
    </div>
  );
}
