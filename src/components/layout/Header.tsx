'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronDown, Menu, X } from 'lucide-react';
import type { GroupRecord, SiteSettingsHome, ThemeRecord, WorkshopEventRecord } from '@/types/rca';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { useLanguage } from '@/components/i18n/LanguageProvider';
import { ThemeToggleButton } from './ThemeProvider';
import { resolveBrandLogo } from '@/lib/mediaUrl';

interface HeaderProps {
  groups: GroupRecord[];
  themes: ThemeRecord[];
  settings: SiteSettingsHome;
  nextWorkshop?: WorkshopEventRecord | null;
}

export function Header({ groups, themes, settings, nextWorkshop }: HeaderProps) {
  const pathname = usePathname();
  const { t } = useLanguage();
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

  const brandName = settings.brandName?.trim() || 'Richa Chandrawanshi Arts';
  const brandLogo = resolveBrandLogo(settings.brandLogoUrl);

  const catalogueGroups = groups.filter((g) => g.defaultAction !== 'consultation');
  const commissionGroups = groups.filter((g) => g.defaultAction === 'consultation');

  const themesByGroup = (groupId: string) =>
    themes.filter(
      (t) => t.groupId === groupId && (t.status === 'live' || t.status === 'coming_soon')
    );

  return (
    <header
      className={`sticky top-0 z-50 w-full max-w-full overflow-x-clip backdrop-blur-xl transition-all duration-300 bg-[var(--rca-header-bg)] ${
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

      {/* Top strip reserved exclusively for the next upcoming workshop; hidden when none scheduled */}
      {nextWorkshop && (
        <div className="bg-[var(--rca-deep-ink)] text-[#F8F5EF] text-[10px] sm:text-[11px] font-ui tracking-[0.14em] py-1.5 px-4 text-center border-b border-[#2E4A43]">
          <Link
            href={`/workshops?event=${encodeURIComponent(nextWorkshop.id)}`}
            className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 hover:text-[#B8DFD5] transition-colors"
          >
            <span className="uppercase text-[#E4948F] font-semibold">{t('nav_upcoming_workshop')}</span>
            <span aria-hidden="true">·</span>
            <span translate="no">{nextWorkshop.title}</span>
            <span aria-hidden="true">·</span>
            <span className="opacity-85">{nextWorkshop.date}</span>
            <span aria-hidden="true">·</span>
            <span className="underline underline-offset-4">{t('nav_view_dates')} →</span>
          </Link>
        </div>
      )}

      <div className="rca-container flex h-16 sm:h-20 items-center justify-between gap-2 sm:gap-3 min-w-0 max-w-full">
        <Link
          href="/"
          aria-label={brandName}
          className="group flex items-center gap-2 shrink min-w-0 max-w-[44vw] sm:max-w-[200px] lg:max-w-[180px] xl:max-w-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rca-gold)] rounded-sm"
        >
          {brandLogo.isCustom ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brandLogo.lightSrc}
                alt={brandName}
                className="h-9 sm:h-10 md:h-11 w-auto max-w-[120px] sm:max-w-[155px] object-contain shrink-0"
              />
              <span className="hidden sm:flex flex-col min-w-0">
                <span translate="no" className="font-display italic text-base sm:text-lg tracking-[0.02em] text-[var(--rca-ink)] truncate">
                  {brandName}
                </span>
                {settings.brandTagline && (
                  <span className="hidden xl:block font-ui text-[9px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)] truncate">
                    {settings.brandTagline}
                  </span>
                )}
              </span>
            </>
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brandLogo.lightSrc}
                alt={brandName}
                width={800}
                height={439}
                className="rca-logo-for-light h-9 sm:h-10 md:h-11 w-auto max-w-full object-contain shrink-0"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={brandLogo.darkSrc}
                alt={brandName}
                width={800}
                height={439}
                className="rca-logo-for-dark h-9 sm:h-10 md:h-11 w-auto max-w-full object-contain shrink-0"
              />
            </>
          )}
        </Link>

        {/* Desktop Navigation — spacious museum links; account/pay actions live inside Profile dropdown */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-3 xl:gap-5 min-w-0">
          <div
            className="relative"
            onMouseEnter={() => setOpenMenu('collections')}
            onMouseLeave={() => setOpenMenu(null)}
          >
            <Link
              href="/artworks"
              onClick={() => setOpenMenu(null)}
              className={`inline-flex items-center gap-1 font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.11em] xl:tracking-[0.16em] transition-colors py-3 whitespace-nowrap ${
                pathname?.startsWith('/artworks') || pathname?.startsWith('/collections')
                  ? 'text-[var(--rca-gold-text)]'
                  : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
              }`}
            >
              <span>{t('nav_artworks')}</span>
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
              className={`inline-flex items-center gap-1 font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors py-3 whitespace-nowrap ${
                pathname?.startsWith('/custom-artworks')
                  ? 'text-[var(--rca-gold-text)]'
                  : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
              }`}
            >
              <span>{t('nav_custom_art')}</span>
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
            className={`font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/workshops')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            {t('nav_workshops')}
          </Link>
          <Link
            href="/collaborations"
            className={`font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/collaborations')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            {t('nav_collaborations')}
          </Link>
          <Link
            href="/journal"
            className={`font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/journal')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            {t('nav_journal')}
          </Link>
          <Link
            href="/about"
            className={`font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/about')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            {t('nav_about')}
          </Link>
          <Link
            href="/contact"
            className={`font-ui text-[10.5px] xl:text-[11px] uppercase tracking-[0.1em] xl:tracking-[0.15em] transition-colors whitespace-nowrap ${
              pathname?.startsWith('/contact')
                ? 'text-[var(--rca-gold-text)] underline decoration-[var(--rca-gold)] underline-offset-8'
                : 'text-[var(--rca-ink-secondary)] hover:text-[var(--rca-ink)]'
            }`}
          >
            {t('nav_contact')}
          </Link>
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 min-w-0">
          <div className="hidden xl:block">
            <LanguageSwitcher compact />
          </div>
          <div className="hidden lg:block">
            <ThemeToggleButton />
          </div>
          <Link
            href="/order-request"
            className="hidden xl:inline-flex rca-btn-secondary rounded-full px-3.5 py-1.5 text-[10.5px] whitespace-nowrap"
          >
            {t('nav_enquire')}
          </Link>
          <div className="shrink-0">
            <GoogleSignInButton compact />
          </div>
          <button
            type="button"
            className="lg:hidden inline-flex shrink-0 items-center justify-center rounded-full border border-[var(--rca-border)] bg-[var(--rca-card)] p-2 text-[var(--rca-ink)] hover:border-[var(--rca-gold)]"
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
            <div className="flex flex-wrap items-center justify-end gap-2">
              <ThemeToggleButton showLabel />
              <LanguageSwitcher />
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
              {t('nav_custom_art')}
            </Link>
            <Link href="/workshops" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              {t('nav_workshops')}
            </Link>
            <Link href="/collaborations" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              {t('nav_collaborations')}
            </Link>
            <Link href="/journal" onClick={() => setMobileOpen(false)} className="font-ui text-xs uppercase tracking-[0.14em] py-1">
              {t('nav_journal')}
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
              WhatsApp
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
