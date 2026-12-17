'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { SiteSettingsHome } from '@/types/rca';
import { resolveMediaUrl } from '@/lib/mediaUrl';

export function Footer({ settings }: { settings: SiteSettingsHome }) {
  const pathname = usePathname();
  if (pathname?.startsWith('/admin')) return null;

  const { contact } = settings;

  return (
    <footer className="border-t border-[#2A2823] bg-[#0B0B0A] text-[#F5F2EB]">
      <div className="rca-container py-16 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <div className="flex items-center gap-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveMediaUrl(settings.brandLogoUrl) || '/images/rca-logo-crest.svg'}
              alt={`${settings.brandName} crest`}
              className="h-11 w-11 object-cover rounded-sm border border-[#DFC072]/60 shadow-sm"
            />
            <div>
              <p className="font-display text-2xl tracking-[0.04em] text-white">
                {settings.brandName}
              </p>
              <p className="font-ui text-[10px] uppercase tracking-[0.22em] text-[#DFC072]">
                {settings.brandTagline}
              </p>
            </div>
          </div>
          <p className="text-sm leading-relaxed text-[#C7C2B8] max-w-md">
            {settings.footerDescription}
          </p>
          <p className="inline-block border border-[#DFC072]/35 bg-[#171512] px-3 py-1.5 text-[11px] font-ui uppercase tracking-[0.14em] text-[#DFC072]">
            {settings.footerNotice}
          </p>
        </div>

        <div className="md:col-span-3 space-y-3.5">
          <h2 className="font-ui text-xs uppercase tracking-[0.2em] text-[#DFC072]">
            Gallery &amp; Quick Links
          </h2>
          <ul className="space-y-2.5 text-sm text-[#C7C2B8]">
            <li>
              <Link href="/artworks" className="hover:text-white transition-colors">
                Artworks
              </Link>
            </li>
            <li>
              <Link href="/custom-artworks" className="hover:text-white transition-colors">
                Custom Commissions
              </Link>
            </li>
            <li>
              <Link href="/workshops" className="hover:text-white transition-colors">
                Workshops
              </Link>
            </li>
            <li>
              <Link href="/journal" className="hover:text-white transition-colors">
                Journal
              </Link>
            </li>
            <li>
              <Link href="/about" className="hover:text-white transition-colors">
                About Richa
              </Link>
            </li>
            <li>
              <Link href="/pay" className="hover:text-[#DFC072] transition-colors text-white">
                Order Payment
              </Link>
            </li>
            <li>
              <Link href="/order-request" className="hover:text-[#DFC072] transition-colors text-white">
                Enquire / Request Commission
              </Link>
            </li>
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3.5">
          <h2 className="font-ui text-xs uppercase tracking-[0.2em] text-[#DFC072]">
            Connect &amp; Legal
          </h2>
          <ul className="space-y-2.5 text-sm text-[#C7C2B8]">
            <li>
              Email:{' '}
              <a
                href={`mailto:${contact.email}`}
                className="text-white underline decoration-[#464137] underline-offset-4 hover:decoration-[#DFC072] hover:text-[#DFC072] transition-colors"
              >
                {contact.email}
              </a>
            </li>
            <li>
              WhatsApp:{' '}
              <a
                href={`https://wa.me/${contact.whatsappNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline decoration-[#464137] underline-offset-4 hover:decoration-[#DFC072] hover:text-[#DFC072] transition-colors"
              >
                {contact.whatsappDisplay}
              </a>
            </li>
            <li>
              Instagram:{' '}
              <a
                href={contact.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-white underline decoration-[#464137] underline-offset-4 hover:decoration-[#DFC072] hover:text-[#DFC072] transition-colors"
              >
                {contact.instagramHandle}
              </a>
            </li>
          </ul>
          <div className="pt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#9E9990]">
            <Link href="/legal/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link href="/legal/shipping" className="hover:text-white transition-colors">
              Shipping &amp; Delivery
            </Link>
            <Link href="/legal/refund" className="hover:text-white transition-colors">
              Refund Policy
            </Link>
            <Link href="/dashboard" className="hover:text-[#DFC072] transition-colors">
              Collector Dashboard
            </Link>
            <Link href="/admin" className="hover:text-[#DFC072] transition-colors">
              Admin
            </Link>
          </div>
        </div>
      </div>

      <div className="border-t border-[#1F1D19] bg-[#070706] py-5">
        <div className="rca-container flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#9E9990]">
          <p>© {new Date().getFullYear()} {settings.brandName}. All rights reserved.</p>
          <p>Handcrafted to order · No shopping cart · Pay only via verified order link</p>
        </div>
      </div>
    </footer>
  );
}
