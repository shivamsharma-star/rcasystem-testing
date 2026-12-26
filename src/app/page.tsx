import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Clock, MapPin } from 'lucide-react';
import {
  getAllCatalogueData,
  getJournalPosts,
  getRawStoredSiteSettings,
  getSiteSettings,
  getWorkshopsData,
} from '@/lib/firebase/repository';
import { ArtworkCard } from '@/components/catalogue/ArtworkCard';
import { LuxuryHero } from '@/components/home/LuxuryHero';
import { ArtistSpotlight } from '@/components/home/ArtistSpotlight';
import { SpaceVisualizer } from '@/components/home/SpaceVisualizer';
import { AtelierProcess } from '@/components/home/AtelierProcess';
import { ReelsStrip } from '@/components/home/ReelsStrip';
import { BrandLogosBanner } from '@/components/home/BrandLogosBanner';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { Reveal } from '@/components/ui/Reveal';
import { formatWorkshopDateRange } from '@/lib/workshopDates';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [{ groups, themes, artworks, subtypes }, settings, rawSettings, journalPosts, workshopsData] =
    await Promise.all([
      getAllCatalogueData(false),
      getSiteSettings(),
      getRawStoredSiteSettings(),
      getJournalPosts(false),
      getWorkshopsData(false),
    ]);

  // Always prefer the live Firebase hero video URL on the homepage when one is stored in Firestore
  const heroSettings =
    rawSettings.heroVideoUrl && rawSettings.heroVideoUrl.trim().length > 0
      ? {
          ...settings,
          heroVideoUrl: rawSettings.heroVideoUrl.trim(),
          heroVideoPoster: rawSettings.heroVideoPoster || settings.heroVideoPoster,
        }
      : settings;

  const upcomingWorkshops = workshopsData.events
    .filter((ev) => ev.status === 'live')
    .slice(0, 3);

  const themeMap = new Map(themes.map((t) => [t.id, t]));
  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const subtypeMap = new Map(subtypes.map((s) => [s.id, s]));

  const bestsellers = settings.bestsellerIds
    .map((id) => artworks.find((a) => a.id === id))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .slice(0, 6);

  // Also ensure any live Ocean or SPA works appear cleanly in Bestsellers without dropping admin picks
  const oceanSpaExtras = artworks.filter(
    (a) =>
      a.status === 'live' &&
      !bestsellers.some((b) => b.id === a.id) &&
      /\b(ocean|spa)\b/i.test(`${a.themeSlug} ${a.name} ${a.shortDescription}`)
  );
  const displayBestsellers =
    oceanSpaExtras.length > 0 ? [...bestsellers, ...oceanSpaExtras].slice(0, 6) : bestsellers;

  const featuredThemes = settings.featuredThemeIds
    .map((id) => themes.find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => Boolean(t))
    .slice(0, 6);

  const matchedJournalPreview = settings.journalPreviewIds
    .map((id) => journalPosts.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const journalPreview = (
    matchedJournalPreview.length > 0 ? matchedJournalPreview : journalPosts
  ).slice(0, 3);

  return (
    <div>
      {/* 1. Full-Bleed Luxury Gallery Hero (Live Firebase Video & Editable Copy) */}
      <LuxuryHero settings={heroSettings} />

      {/* 1a. Brief Artist Spotlight (Synced dynamically from About settings) */}
      <ArtistSpotlight settings={settings} />

      {/* 1b. Curated Studio Mediums Strip */}
      {groups.length > 0 && (
        <section
          aria-label="Studio Collections"
          className="border-b border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] py-7"
        >
          <div className="rca-container">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {groups.map((grp, idx) => (
                <Link
                  key={grp.id}
                  href={`/collections/${grp.slug}`}
                  className="group rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] px-4 py-4 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 flex flex-col justify-between gap-1.5"
                >
                  <span className="font-ui text-[9px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                    0{idx + 1} · {grp.defaultAction === 'consultation' ? 'Bespoke' : 'Gallery'}
                  </span>
                  <span className="font-display text-lg text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors leading-tight">
                    {grp.name}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 2. Collector Favourites / Bestsellers */}
      <section className="py-16 md:py-24 bg-[var(--rca-canvas)]">
        <div className="rca-container">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 border-b border-[var(--rca-border)] pb-6">
              <div>
                <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)] mb-2">
                  {settings.bestsellersEyebrow}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                  {settings.bestsellersTitle}
                </h2>
              </div>
              <Link
                href="/collections/artworks"
                className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)] underline decoration-[var(--rca-border-strong)] underline-offset-4 hover:decoration-[var(--rca-gold)]"
              >
                View All Collections
              </Link>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {displayBestsellers.map((art, idx) => (
              <Reveal key={art.id} delayMs={idx * 70}>
                <ArtworkCard
                  artwork={art}
                  theme={themeMap.get(art.themeId)}
                  group={groupMap.get(art.primaryGroupId)}
                  subtype={art.subtypeId ? subtypeMap.get(art.subtypeId) : undefined}
                />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 2b. Atelier Ethos Editorial Statement */}
      <section className="py-14 md:py-20 bg-[#141413] text-white border-y border-[#2A2823]">
        <div className="rca-container max-w-4xl text-center space-y-5">
          <Reveal>
            <p className="font-ui text-[11px] uppercase tracking-[0.28em] text-[#DFC072]">
              {settings.ethosEyebrow}
            </p>
            <blockquote className="mt-4 font-display text-2xl sm:text-4xl lg:text-[2.65rem] leading-[1.22] text-[#FAF8F4]">
              &ldquo;{settings.ethosQuote}&rdquo;
            </blockquote>
            <p className="mt-4 font-ui text-xs uppercase tracking-[0.2em] text-[#A8A39A]">
              {settings.ethosAttribution}
            </p>
          </Reveal>
        </div>
      </section>

      {/* 3. Featured Themes */}
      <section className="py-16 md:py-24 border-t border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
        <div className="rca-container">
          <Reveal>
            <div className="max-w-xl mb-12">
              <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)] mb-2">
                {settings.themesEyebrow}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                {settings.themesTitle}
              </h2>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredThemes.map((theme, idx) => {
              const isSoon = theme.status === 'coming_soon';
              const href = isSoon
                ? `/coming-soon/${theme.slug}`
                : `/collections/${theme.groupSlug}/${theme.slug}`;
              return (
                <Reveal key={theme.id} delayMs={idx * 65}>
                  <Link
                    href={href}
                    className="group block rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-[0_20px_44px_rgba(0,0,0,0.12)] hover:-translate-y-0.5 transition-all duration-300"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-4">
                      <GalleryImage
                        src={theme.coverImage || '/images/gallery-lotus.svg'}
                        alt={theme.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover gallery-card-media"
                      />
                      {isSoon && (
                        <span className="absolute left-3 top-3 bg-[#111111]/90 border border-[#DFC072]/40 px-3 py-1 font-ui text-[10px] uppercase tracking-[0.18em] text-[#DFC072]">
                          {theme.launch.ribbon || 'Coming Soon'}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display text-2xl text-[var(--rca-ink)]">{theme.name}</h3>
                    {theme.subtitle && (
                      <p className="font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] mt-1">
                        {theme.subtitle}
                      </p>
                    )}
                    <p className="mt-2 text-sm text-[var(--rca-ink-secondary)] line-clamp-2">
                      {theme.description}
                    </p>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3b. Interactive Spatial Light & Medium Preview */}
      <SpaceVisualizer
        eyebrow={settings.visualizerEyebrow}
        title={settings.visualizerTitle}
        moods={settings.visualizerMoods}
        items={settings.visualizerItems}
      />

      {/* 3c. Interactive Atelier Commission Process */}
      <AtelierProcess
        eyebrow={settings.processEyebrow}
        title={settings.processTitle}
        stages={settings.processStages}
        brandName={settings.brandName}
      />

      {/* 4. Prominent Upcoming Workshop Museum Banner + Live Batches on Main Page */}
      {settings.upcomingWorkshopBanner.enabled && (
        <section className="py-16 md:py-24 bg-[var(--rca-canvas-warm)] border-y border-[var(--rca-border)]">
          <div className="rca-container space-y-10">
            <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-xs">
              <Reveal className="max-w-2xl space-y-2.5">
                <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)]">
                  {settings.upcomingWorkshopBanner.eyebrow || 'UPCOMING WORKSHOP'}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                  {settings.upcomingWorkshopBanner.title || 'Create with Richa →'}
                </h2>
                <p className="text-sm sm:text-base text-[var(--rca-ink-secondary)]">
                  {settings.upcomingWorkshopBanner.subtitle ||
                    'Join our upcoming offline and live online studio sessions. Limited seats per batch.'}
                </p>
              </Reveal>
              <Reveal delayMs={100}>
                <Link
                  href={
                    upcomingWorkshops[0]
                      ? `/workshops?event=${encodeURIComponent(upcomingWorkshops[0].id)}`
                      : settings.upcomingWorkshopBanner.ctaHref || '/workshops'
                  }
                  className="rca-btn-primary rounded-full px-8 py-4 text-xs shrink-0"
                >
                  <span>
                    {settings.upcomingWorkshopBanner.ctaLabel || 'View Schedule & Register'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Reveal>
            </div>

            {upcomingWorkshops.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {upcomingWorkshops.map((ev) => (
                  <article
                    key={ev.id}
                    className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 flex flex-col justify-between gap-5 shadow-xs hover:border-[var(--rca-gold)] transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-[10px] font-ui uppercase tracking-[0.16em]">
                        <span className="rounded-full border border-[var(--rca-gold)]/45 bg-[var(--rca-gold-tint)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-medium">
                          {ev.type}
                        </span>
                        <span className="text-[var(--rca-ink-muted)]">{ev.theme}</span>
                      </div>
                      <h3 className="font-display text-2xl text-[var(--rca-ink)] leading-snug">
                        {ev.title}
                      </h3>
                      <p className="text-xs text-[var(--rca-ink-secondary)] line-clamp-2">
                        {ev.description}
                      </p>
                      <div className="pt-2 space-y-1 text-xs text-[var(--rca-ink-secondary)]">
                        <p className="flex items-center gap-2">
                          <Calendar className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                          <span>{formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)}</span>
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                          <span>
                            {ev.startTime} – {ev.endTime} IST
                          </span>
                        </p>
                        <p className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                          <span>{ev.city} · {ev.venue}</span>
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[var(--rca-border)] flex items-center justify-between">
                      <span className="text-sm font-medium text-[var(--rca-ink)]">
                        {ev.feeInr != null ? `₹${ev.feeInr.toLocaleString('en-IN')}` : 'Studio Quote'}
                      </span>
                      <Link
                        href={`/workshops?event=${encodeURIComponent(ev.id)}`}
                        className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)] hover:text-[var(--rca-ink)] font-medium"
                      >
                        Request a seat →
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 5. From the Journal (Horizontal Editorial 2-Column Museum Cards) */}
      <section className="py-16 md:py-24 bg-[var(--rca-canvas)]">
        <div className="rca-container">
          <Reveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12 border-b border-[var(--rca-border)] pb-6">
              <div>
                <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)] mb-2">
                  {settings.journalEyebrow}
                </p>
                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                  {settings.journalTitle || 'From the Journal →'}
                </h2>
              </div>
              <Link
                href="/journal"
                className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)] underline decoration-[var(--rca-border-strong)] underline-offset-4 hover:decoration-[var(--rca-gold)]"
              >
                Read All Essays
              </Link>
            </div>
          </Reveal>

          {journalPreview.length === 0 ? (
            <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-8 text-center text-sm text-[var(--rca-ink-secondary)]">
              <p>Studio essays and collector notes are being updated.</p>
              <Link href="/journal" className="mt-3 inline-block font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)] underline">
                Visit Studio Journal →
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {journalPreview.slice(0, 3).map((post, idx) => (
                <Reveal key={post.id} delayMs={idx * 75}>
                  <article className="group rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 sm:p-5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 flex flex-col h-full">
                    <Link
                      href={`/journal/${post.slug}`}
                      className="block relative aspect-[4/3] overflow-hidden rounded-xl bg-[var(--rca-surface-muted)] mb-5"
                    >
                      <GalleryImage
                        src={post.coverImage || '/images/gallery-lotus.svg'}
                        alt={post.coverAlt || post.title}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover gallery-card-media"
                      />
                    </Link>
                    <div className="flex flex-col flex-1 justify-between">
                      <div>
                        <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          {post.category} · {post.publishedAt}
                        </p>
                        <h3 className="mt-2 font-display text-2xl text-[var(--rca-ink)] leading-snug">
                          <Link
                            href={`/journal/${post.slug}`}
                            className="hover:text-[var(--rca-gold-text)] transition-colors"
                          >
                            {post.title}
                          </Link>
                        </h3>
                        <p className="mt-2.5 text-sm text-[var(--rca-ink-secondary)] leading-relaxed line-clamp-3">
                          {post.excerpt}
                        </p>
                      </div>
                      <Link
                        href={`/journal/${post.slug}`}
                        className="mt-5 pt-3 border-t border-[var(--rca-border)]/70 inline-flex items-center justify-between font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors"
                      >
                        <span>Read Essay</span>
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </Reveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 6. Rotating / Embeddable Instagram Reels */}
      <ReelsStrip
        reels={settings.reels}
        instagramUrl={settings.contact.instagramUrl}
        instagramHandle={settings.contact.instagramHandle}
        eyebrow={settings.reelsEyebrow}
        title={settings.reelsTitle}
      />

      {/* 7. Rotating Brand Logos */}
      <BrandLogosBanner logos={settings.brandLogos} heading={settings.brandLogosTitle} />
    </div>
  );
}
