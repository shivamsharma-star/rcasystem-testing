import React from 'react';
import type { Metadata } from 'next';
import { Mail, MapPin } from 'lucide-react';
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
  const studioAddress =
    contact.studioAddress?.trim() ||
    'Mahadev Stationary, 1st Floor, Banjara Layout Main Road, Horamavu Agara, Horamavu, Bengaluru, Karnataka – 560113, India.';
  const facebookUrl = contact.facebookUrl?.trim() || 'https://www.facebook.com/share/19FCEUSepJ/';
  const whatsappDigits = (contact.whatsappNumber || '918660693683').replace(/\D/g, '');

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <h1 className="font-display italic text-4xl sm:text-5xl text-[var(--rca-ink)]">
            Contact us
          </h1>
          <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)]">
            Let&apos;s talk art. For bespoke commissions, collaborations, private workshops, or order
            support, reach us directly via WhatsApp, email, or the form.
          </p>

          <div className="border-t border-[var(--rca-border)] pt-6 space-y-5 text-sm">
            <div>
              <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                Business Name
              </p>
              <p className="text-[var(--rca-ink)] font-medium mt-0.5">
                {settings.brandName || 'Richa Chandrawanshi Arts'}
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-4 w-4 mt-1 shrink-0 text-[var(--rca-gold-text)]" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Email ID
                </p>
                <a href={`mailto:${contact.email}`} className="text-[var(--rca-ink)] underline underline-offset-4 break-all">
                  {contact.email}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="h-4 w-4 mt-1 shrink-0 text-[var(--rca-gold-text)]"
              >
                <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.9 11.9 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.22-3.76.99 1-3.66-.23-.38a9.85 9.85 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.89 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
              </svg>
              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Official WhatsApp Number
                </p>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--rca-ink)] underline underline-offset-4"
                >
                  {contact.whatsappDisplay}
                </a>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="h-4 w-4 mt-1 shrink-0 text-[var(--rca-gold-text)]" aria-hidden="true" />
              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Studio Address
                </p>
                <p className="text-[var(--rca-ink-secondary)] leading-relaxed">
                  {studioAddress}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-4 w-4 mt-1 shrink-0 text-[var(--rca-gold-text)]"
              >
                <rect x="2.5" y="2.5" width="19" height="19" rx="5" ry="5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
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
            <div className="flex items-start gap-3">
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="h-4 w-4 mt-1 shrink-0 text-[var(--rca-gold-text)]"
              >
                <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.3-.14-2.47-.14-2.44 0-4.12 1.49-4.12 4.23v2.37H7.44v3.2h2.76V22h3.3Z" />
              </svg>
              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                  Facebook
                </p>
                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[var(--rca-ink)] underline underline-offset-4"
                >
                  Richa Chandrawanshi Arts on Facebook
                </a>
              </div>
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
