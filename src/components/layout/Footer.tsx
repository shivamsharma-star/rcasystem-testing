'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, MapPin } from 'lucide-react';
import type { SiteSettingsHome } from '@/types/rca';
import { resolveBrandLogo } from '@/lib/mediaUrl';
import { useLanguage } from '@/components/i18n/LanguageProvider';

function WhatsAppIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.9 11.9 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.88 9.88 0 0 1-5.04-1.38l-.36-.22-3.76.99 1-3.66-.23-.38a9.85 9.85 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.89 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.21 5.09 4.5.71.31 1.27.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35Z" />
    </svg>
  );
}

function InstagramIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2.5" y="2.5" width="19" height="19" rx="5" ry="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M13.5 22v-8.2h2.75l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14c-.3-.04-1.3-.14-2.47-.14-2.44 0-4.12 1.49-4.12 4.23v2.37H7.44v3.2h2.76V22h3.3Z" />
    </svg>
  );
}

export function Footer({ settings }: { settings: SiteSettingsHome }) {
  const pathname = usePathname();
  const { t } = useLanguage();
  if (pathname?.startsWith('/admin')) return null;

  const { contact } = settings;
  const brandName = settings.brandName?.trim() || 'Richa Chandrawanshi Arts';
  const brandLogo = resolveBrandLogo(settings.brandLogoUrl);
  const studioAddress =
    contact.studioAddress?.trim() ||
    'Mahadev Stationary, 1st Floor, Banjara Layout Main Road, Horamavu Agara, Horamavu, Bengaluru, Karnataka – 560113, India.';
  const facebookUrl = contact.facebookUrl?.trim() || 'https://www.facebook.com/share/19FCEUSepJ/';
  const whatsappDigits = (contact.whatsappNumber || '918660693683').replace(/\D/g, '');

  return (
    <footer className="border-t border-[#2E4A43] bg-[var(--rca-deep-ink)] text-[#F8F5EF]">
      <div className="rca-container py-14 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-10">
        <div className="sm:col-span-2 md:col-span-4 space-y-4">
          {brandLogo.isCustom ? (
            <div className="flex items-center gap-3.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brandLogo.darkSrc}
                alt={brandName}
                className="h-11 w-auto max-w-[140px] object-contain shrink-0"
              />
              <div>
                <p translate="no" className="font-display italic text-2xl tracking-[0.02em] text-[#F8F5EF]">
                  {brandName}
                </p>
                {settings.brandTagline && (
                  <p className="font-ui text-[10px] uppercase tracking-[0.22em] text-[#9CC7BC]">
                    {settings.brandTagline}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <Link href="/" aria-label={brandName} className="inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={brandLogo.darkSrc}
                  alt={brandName}
                  width={800}
                  height={439}
                  className="h-14 sm:h-16 w-auto object-contain"
                />
              </Link>
              {settings.brandTagline && (
                <p className="font-ui text-[10px] uppercase tracking-[0.22em] text-[#9CC7BC]">
                  {settings.brandTagline}
                </p>
              )}
            </div>
          )}
          <p className="text-sm leading-relaxed text-[#D2DDD9] max-w-sm">
            {settings.footerDescription}
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`WhatsApp (${contact.whatsappDisplay})`}
              title="WhatsApp"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#D2DDD9] hover:border-[#8CC4B6] hover:bg-[#28584E] hover:text-white transition-colors"
            >
              <WhatsAppIcon className="h-4 w-4" />
            </a>
            <a
              href={contact.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Instagram (${contact.instagramHandle})`}
              title="Instagram"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#D2DDD9] hover:border-[#8CC4B6] hover:bg-[#28584E] hover:text-white transition-colors"
            >
              <InstagramIcon className="h-4 w-4" />
            </a>
            <a
              href={facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook (Richa Chandrawanshi Arts)"
              title="Facebook"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#D2DDD9] hover:border-[#8CC4B6] hover:bg-[#28584E] hover:text-white transition-colors"
            >
              <FacebookIcon className="h-4 w-4" />
            </a>
            <a
              href={`mailto:${contact.email}`}
              aria-label={`Email (${contact.email})`}
              title="Email"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#D2DDD9] hover:border-[#8CC4B6] hover:bg-[#28584E] hover:text-white transition-colors"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>

          <p className="inline-block border border-[#8CC4B6]/40 bg-[#17302A] px-3 py-1.5 text-[11px] font-ui uppercase tracking-[0.14em] text-[#B8DFD5]">
            {t('footer_worldwide_shipping')}
          </p>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h2 className="font-ui text-xs uppercase tracking-[0.18em] text-[#9CC7BC]">
            {t('footer_explore')}
          </h2>
          <ul className="space-y-2 text-sm text-[#D2DDD9]">
            <li><Link href="/artworks" className="hover:text-white transition-colors">{t('nav_artworks')}</Link></li>
            <li><Link href="/custom-artworks" className="hover:text-white transition-colors">{t('nav_custom_art')}</Link></li>
            <li><Link href="/workshops" className="hover:text-white transition-colors">{t('nav_workshops')}</Link></li>
            <li><Link href="/collaborations" className="hover:text-white transition-colors">{t('nav_collaborations')}</Link></li>
            <li><Link href="/journal" className="hover:text-white transition-colors">{t('nav_journal')}</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h2 className="font-ui text-xs uppercase tracking-[0.18em] text-[#9CC7BC]">
            {t('footer_studio')}
          </h2>
          <ul className="space-y-2 text-sm text-[#D2DDD9]">
            <li><Link href="/about" className="hover:text-white transition-colors">{t('nav_about')}</Link></li>
            <li><Link href="/contact" className="hover:text-white transition-colors">{t('nav_contact')}</Link></li>
            <li><Link href="/order-request" className="hover:text-white transition-colors">Request an artwork</Link></li>
            <li><Link href="/dashboard" className="hover:text-white transition-colors">{t('nav_account')}</Link></li>
            <li><Link href="/pay" className="hover:text-white transition-colors">{t('nav_pay_order')}</Link></li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3">
          <h2 className="font-ui text-xs uppercase tracking-[0.18em] text-[#9CC7BC]">
            {t('footer_information')}
          </h2>
          <ul className="space-y-3 text-sm text-[#D2DDD9]">
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#9CC7BC]">
                <WhatsAppIcon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[#9CC7BC]">
                  Official WhatsApp
                </p>
                <a
                  href={`https://wa.me/${whatsappDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-white underline decoration-[#486B62] underline-offset-4 hover:text-[#B8DFD5] transition-colors"
                >
                  {contact.whatsappDisplay}
                </a>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#9CC7BC]">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[#9CC7BC]">
                  Email ID
                </p>
                <a
                  href={`mailto:${contact.email}`}
                  className="text-white underline decoration-[#486B62] underline-offset-4 hover:text-[#B8DFD5] transition-colors break-all"
                >
                  {contact.email}
                </a>
              </div>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#3E635A] bg-[#17302A] text-[#9CC7BC]">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[#9CC7BC]">
                  Studio Address
                </p>
                <p className="text-[13px] leading-relaxed text-[#E3ECE8]">
                  {studioAddress}
                </p>
              </div>
            </li>
          </ul>
          <div className="pt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#C2D1CC]">
            <Link href="/legal/terms" className="hover:text-white transition-colors">{t('footer_terms')}</Link>
            <Link href="/legal/shipping" className="hover:text-white transition-colors">{t('footer_shipping')}</Link>
            <Link href="/legal/refund" className="hover:text-white transition-colors">{t('footer_refund')}</Link>
            <Link href="/legal/privacy" className="hover:text-white transition-colors">{t('footer_privacy')}</Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#2E4A43] bg-[#162A25] pt-5 pb-20 sm:pb-5">
        <div className="rca-container flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#C2D1CC] sm:pr-24">
          <p>© {new Date().getFullYear()} <span translate="no">{brandName}</span>. All rights reserved.</p>
          <p className="text-center">
            Developed by{' '}
            <a
              href="https://softmax.in"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline decoration-[#486B62] underline-offset-4 hover:text-[#B8DFD5] transition-colors"
            >
              Softmax.in
            </a>
          </p>
          <p>{t('footer_worldwide_shipping')}</p>
        </div>
      </div>
    </footer>
  );
}
