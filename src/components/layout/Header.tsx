'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, X } from 'lucide-react';
import type { GroupRecord, SiteSettingsHome, ThemeRecord } from '@/types/rca';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { ThemeToggleButton } from './ThemeProvider';
import { resolveMediaUrl } from '@/lib/mediaUrl';

interface HeaderProps {
  groups: GroupRecord[];
  themes: ThemeRecord[];
  settings: SiteSettingsHome;
}

export function Header({ groups, themes, settings }: HeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'collections' | 'commissions' | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname?.startsWith('/admin')) return null;

  const catalogueGroups = groups.filter((g) => g.defaultAction !== 'consultation');
  const commissionGroups = groups.filter((g) => g.defaultAction === 'consultation');

  const themesByGroup = (groupId: string) =>
    themes.filter(
      (t) => t.groupId === groupId && (t.status === 'live' || t.status === 'coming_soon')
    );

  return (
    <header
      className={`sticky top-0 z-50 w-full backdrop-blur-xl transition-all duration-300 bg-[var(--rca-header-bg)] ${
        scrolled
          ? 'shadow-[0_10px_34px_rgba(0,0,0,0.12)] border-b border-[var(--rca-border-strong)]'
          : 'border-b border-[var(--rca-border)]'
      }`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:bg-[var(--rca-cta-bg)] focus:px-4 focus:py-2 focus:text-xs focus:text-[var(--rca-cta-text)]"
      >
        Skip to content
      </a>

      {/* Subtle Top Studio Announcement Strip (Dynamic from Firestore) */}
      <div className="bg-[#111111] text-[#E6E0D3] text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.2em] py-1.5 px-4 text-center border-b border-[#2A2823]">
        <span>{settings.announcementBarText}</span>
      </div>

      <div className="rca-container flex h-16 sm:h-20 items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="group flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 lg:flex-initial lg:shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={resolveMediaUrl(settings.brandLogoUrl) || '/images/rca-logo-crest.svg'}
            alt={`${settings.brandName} crest`}
            className="h-9 w-9 sm:h-10 sm:w-10 object-cover rounded-sm border border-[var(--rca-gold)]/50 shadow-xs shrink-0"
          />
          <span className="flex flex-col min-w-0">
            <span className="font-display text-base sm:text-xl lg:text-2xl tracking-[0.03em] text-[var(--rca-ink)] truncate">
              {settings.brandName}
            </span>
            <span className="font-ui text-[8px] sm:text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)] truncate">
              {settings.brandTagline}
            </span>
          </span>
        </Link>

        {/* Desktop Navigation — spacious museum links; account/pay actions live inside Profile dropdown */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu('collections')}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <Link
              href="/artworks"
              onClick={() => setOpenMenu(null)}
              className={`inline-flex items-center gap-1 font-ui text-[11px] uppercase tracking-[0.16em] transition-colors py-3 whitespace-nowrap ${
                pathname?.startsWith('/artworks') || pathname?.startsWith('/collections')
                  ? 'text-[var(--rca-gold-text)]'
                  : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
              }`}
            >
              <span>Artworks</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {openMenu === 'collections' && (
              <div className="absolute left-0 top-full w-[680px] rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-7 shadow-2xl">
                <div className="grid grid-cols-2 gap-x-8 gap-y-6">
                  {catalogueGroups.map((group) => (
                    <div key={group.id}>
                      <Link
                        href={`/collections/${group.slug}`}
                        onClick={() => setOpenMenu(null)}
                        className="font-display text-xl text-[var(--rca-ink)] hover:text-[var(--rca-gold-text)] transition-colors block border-b border-[var(--rca-border)] pb-2 mb-2.5"
                      >
                        {group.name}
                      </Link>
                      <ul className="space-y-1">
                        {themesByGroup(group.id).map((theme) => (
                          <li key={theme.id}>
                            <Link
                              href={
                                theme.status === 'coming_soon'
                                  ? `/coming-soon/${theme.slug}`
                                  : `/collections/${group.slug}/${theme.slug}`
                              }
                              onClick={() => setOpenMenu(null)}
                              className="flex items-center justify-between text-xs text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)] py-0.5"
                            >
                              <span>{theme.name}</span>
                              {theme.status === 'coming_soon' && (
                                <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                                  Soon
                                </span>
                              )}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div
            className="relative"
            onMouseEnter={() => setOpenMenu('commissions')}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <Link
              href="/custom-artworks"
              onClick={() => setOpenMenu(null)}
              className={`inline-flex items-center gap-1 font-ui text-[11px] uppercase tracking-[0.16em] transition-colors py-3 whitespace-nowrap ${
                pathname?.startsWith('/custom-artworks')
                  ? 'text-[var(--rca-gold-text)]'
                  : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
              }`}
            >
              <span>Custom Artworks</span>
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            {openMenu === 'commissions' && (
              <div className="absolute left-0 top-full w-[420px] rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-6 shadow-2xl space-y-5">
                {commissionGroups.map((group) => (
                  <div
                    key={group.id}
                    className="border-b last:border-b-0 border-[var(--rca-border)] pb-4 last:pb-0"
                  >
                    <Link
                      href={`/collections/${group.slug}`}
                      onClick={() => setOpenMenu(null)}
                      className="font-display text-xl text-[var(--rca-ink)] hover:text-[var(--rca-gold-text)] block"
                    >
                      {group.name}
                    </Link>
                    <p className="text-xs text-[var(--rca-ink-muted)] mt-1 line-clamp-2">
                      {group.description}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/workshops"
            className={`font-ui text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/workshops')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            Workshops
          </Link>
          <Link
            href="/journal"
            className={`font-ui text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/journal')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            Journal
          </Link>
          <Link
            href="/about"
            className={`font-ui text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/about')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            About
          </Link>
          <Link
            href="/contact"
            className={`font-ui text-[11px] uppercase tracking-[0.16em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/contact')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            Contact
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <ThemeToggleButton />
          <Link
            href="/order-request"
            className="hidden sm:inline-flex rca-btn-secondary rounded-full px-4 py-1.5 text-[11px] whitespace-nowrap"
          >
            Enquire
          </Link>
          <div>
            <GoogleSignInButton compact />
          </div>
          <button
            type="button"
            className="lg:hidden inline-flex items-center justify-center rounded-full border border-[var(--rca-border)] bg-[var(--rca-card)] p-2 text-[var(--rca-ink)] hover:border-[var(--rca-gold)]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="lg:hidden border-t border-[var(--rca-border)] bg-[var(--rca-card)] px-5 py-5 space-y-5 max-h-[82vh] overflow-y-auto shadow-xl"
        >
          <div className="space-y-3 border-b border-[var(--rca-border)] pb-4">
            <div className="flex items-center justify-between gap-2">
              <GoogleSignInButton />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="rca-btn-secondary rounded-xl px-2.5 py-2 text-[10px] text-center"
              >
                Dashboard
              </Link>
              <Link
                href="/pay"
                onClick={() => setMobileOpen(false)}
                className="rca-btn-secondary rounded-xl px-2.5 py-2 text-[10px] text-center"
              >
                Pay Order
              </Link>
              <Link
                href="/order-request"
                onClick={() => setMobileOpen(false)}
                className="rca-btn-primary rounded-xl px-2.5 py-2 text-[10px] text-center"
              >
                Enquire
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[var(--rca-border)]">
            <Link href="/" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Home
            </Link>
            <Link href="/artworks" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Artworks
            </Link>
            <Link href="/custom-artworks" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Custom Artworks
            </Link>
            <Link href="/workshops" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Workshops
            </Link>
            <Link href="/journal" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Journal
            </Link>
            <Link href="/about" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              About Richa
            </Link>
            <Link href="/contact" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              Contact
            </Link>
            <a
              href={`https://wa.me/${settings.contact.whatsappNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileOpen(false)}
              className="font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-gold-text)] py-1"
            >
              WhatsApp Studio →
            </a>
          </div>

          <div className="space-y-4">
            {groups.map((group) => (
              <div key={group.id} className="border-b border-[var(--rca-border)] pb-3">
                <Link
                  href={`/collections/${group.slug}`}
                  onClick={() => setMobileOpen(false)}
                  className="block font-display text-lg text-[var(--rca-ink)] mb-1.5"
                >
                  {group.name}
                </Link>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 pl-2">
                  {themesByGroup(group.id).map((theme) => (
                    <Link
                      key={theme.id}
                      href={
                        theme.status === 'coming_soon'
                          ? `/coming-soon/${theme.slug}`
                          : `/collections/${group.slug}/${theme.slug}`
                      }
                      onClick={() => setMobileOpen(false)}
                      className="text-xs text-[var(--rca-ink-secondary)] py-0.5"
                    >
                      {theme.name}
                      {theme.status === 'coming_soon' ? ' · Soon' : ''}
                    </Link>
                  ))}
                </div>
              </div>
            ))}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <Link href="/workshops" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em]">
                Workshops
              </Link>
              <Link href="/journal" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em]">
                Journal
              </Link>
              <Link href="/about" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em]">
                About
              </Link>
              <Link href="/contact" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em]">
                Contact
              </Link>
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
