'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { SiteSettingsHome } from '@/types/rca';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { fetchDocDirectFromFirestore } from '@/lib/firebase/clientSync';

const LOCAL_FALLBACK_HERO_VIDEO = '/hero/video.mp4';

export function LuxuryHero({ settings }: { settings: SiteSettingsHome }) {
  const [liveSettings, setLiveSettings] = useState<SiteSettingsHome>(settings);
  const [muted, setMuted] = useState(true);
  const [primaryVideoReady, setPrimaryVideoReady] = useState(false);
  const [primaryVideoFailed, setPrimaryVideoFailed] = useState(false);
  const [fallbackVideoReady, setFallbackVideoReady] = useState(false);
  const [fallbackVideoFailed, setFallbackVideoFailed] = useState(false);
  const [liveChecked, setLiveChecked] = useState(
    Boolean(settings.heroVideoUrl && settings.heroVideoUrl.trim().length > 0)
  );
  const primaryVideoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setLiveSettings(settings);
  }, [settings]);

  // Live Firestore check on mount so any hero video or overlay change made in Firebase
  // (Web Admin, Flutter Admin, or Console) takes effect immediately with zero stale video.
  useEffect(() => {
    let active = true;
    fetchDocDirectFromFirestore<Partial<SiteSettingsHome>>('siteSettings', 'home')
      .then((doc) => {
        if (!active || !doc) return;
        setLiveSettings((prev) => {
          const next: SiteSettingsHome = { ...prev };
          const hasLiveVideo =
            typeof doc.heroVideoUrl === 'string' && doc.heroVideoUrl.trim().length > 0;

          if (hasLiveVideo) {
            next.heroVideoUrl = doc.heroVideoUrl!.trim();
          } else if (doc.heroVideoUrl === null || doc.heroVideoUrl === '') {
            if (doc.useHardcodedHero === false) next.heroVideoUrl = null;
          }

          if (typeof doc.heroVideoPoster === 'string' && doc.heroVideoPoster.trim()) {
            next.heroVideoPoster = doc.heroVideoPoster.trim();
          }

          if (doc.useHardcodedHero === false) {
            if (typeof doc.heroEyebrow === 'string') next.heroEyebrow = doc.heroEyebrow;
            if (typeof doc.heroHeadline === 'string') next.heroHeadline = doc.heroHeadline;
            if (typeof doc.heroSubheadline === 'string') next.heroSubheadline = doc.heroSubheadline;
            if (typeof doc.heroCtaLabel === 'string') next.heroCtaLabel = doc.heroCtaLabel;
            if (typeof doc.heroCtaHref === 'string') next.heroCtaHref = doc.heroCtaHref;
            if (typeof doc.heroSecondaryCtaLabel === 'string') {
              next.heroSecondaryCtaLabel = doc.heroSecondaryCtaLabel;
            }
            if (typeof doc.heroSecondaryCtaHref === 'string') {
              next.heroSecondaryCtaHref = doc.heroSecondaryCtaHref;
            }
            if (Array.isArray(doc.heroHighlights)) next.heroHighlights = doc.heroHighlights;
            if (typeof doc.heroAtelierLabel === 'string') {
              next.heroAtelierLabel = doc.heroAtelierLabel;
            }
            if (typeof doc.heroAtelierLinkText === 'string') {
              next.heroAtelierLinkText = doc.heroAtelierLinkText;
            }
            if (typeof doc.heroAtelierLinkHref === 'string') {
              next.heroAtelierLinkHref = doc.heroAtelierLinkHref;
            }
          }
          return next;
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLiveChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const resolvedVideoUrl = resolveMediaUrl(liveSettings.heroVideoUrl);
  const resolvedPosterUrl = resolveMediaUrl(liveSettings.heroVideoPoster || liveSettings.heroImage);
  const resolvedHeroImage = resolveMediaUrl(liveSettings.heroImage) || '/images/gallery-hero.svg';
  const hasConfiguredVideo = Boolean(resolvedVideoUrl && resolvedVideoUrl.trim().length > 0);
  const isSameAsFallback = resolvedVideoUrl === LOCAL_FALLBACK_HERO_VIDEO;

  // CRITICAL: Wait until live Firestore check finishes before ever considering local fallback.
  // If a Firebase video URL is set, NEVER show the old local /hero/video.mp4!
  const shouldUseFallbackVideo =
    liveChecked && !hasConfiguredVideo && !isSameAsFallback && !fallbackVideoFailed;

  const activePrimaryReady = hasConfiguredVideo && primaryVideoReady && !primaryVideoFailed;
  const activeFallbackReady = shouldUseFallbackVideo && fallbackVideoReady;
  const anyVideoReady = activePrimaryReady || activeFallbackReady;

  useEffect(() => {
    setPrimaryVideoReady(false);
    setPrimaryVideoFailed(false);
    if (!resolvedVideoUrl) return;
    const el = primaryVideoRef.current;
    if (el) {
      if (el.readyState >= 2) {
        setPrimaryVideoReady(true);
      } else {
        el.load();
      }
      el.play().catch(() => {});
    }
  }, [resolvedVideoUrl]);

  useEffect(() => {
    if (!shouldUseFallbackVideo) return;
    const fb = fallbackVideoRef.current;
    if (!fb) return;
    if (fb.readyState >= 2) {
      setFallbackVideoReady(true);
    }
    fb.play().catch(() => {});
  }, [shouldUseFallbackVideo]);

  const eyebrow = (liveSettings.heroEyebrow || '').trim();
  const headline = (liveSettings.heroHeadline || '').trim();
  const subheadline = (liveSettings.heroSubheadline || '').trim();
  const ctaLabel = (liveSettings.heroCtaLabel || '').trim();
  const ctaHref = (liveSettings.heroCtaHref || '/artworks').trim() || '/artworks';
  const secondaryCtaLabel = (liveSettings.heroSecondaryCtaLabel || '').trim();
  const secondaryCtaHref =
    (liveSettings.heroSecondaryCtaHref || '/order-request?type=consultation').trim() ||
    '/order-request?type=consultation';
  const highlights = Array.isArray(liveSettings.heroHighlights)
    ? liveSettings.heroHighlights.map((item) => (item || '').trim()).filter(Boolean)
    : [];
  const atelierLabel = (liveSettings.heroAtelierLabel || '').trim();
  const atelierLinkText = (liveSettings.heroAtelierLinkText || '').trim();
  const atelierLinkHref = (liveSettings.heroAtelierLinkHref || '/artworks').trim() || '/artworks';
  const hasBottomLeftPill = Boolean(atelierLabel || atelierLinkText);

  return (
    <section className="relative overflow-hidden bg-[#141413] text-white min-h-[82vh] sm:min-h-[88vh] flex items-center border-b border-[#2C2923]">
      {/* Fixed Parallax Viewport Layer Clipped to Hero Bounds */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden [clip-path:inset(0)]"
      >
        <div className="fixed inset-0 h-screen w-full overflow-hidden">
          {/* Poster / Hero image fades out completely once video plays to keep video crisp */}
          <div
            className={`relative h-full w-full transition-opacity duration-500 ${
              anyVideoReady ? 'opacity-0' : 'opacity-100 animate-ken-burns'
            }`}
          >
            <Image
              src={resolvedPosterUrl || resolvedHeroImage}
              alt={liveSettings.brandName}
              fill
              priority
              unoptimized={
                /^https?:\/\//i.test(resolvedPosterUrl || resolvedHeroImage) ||
                (resolvedPosterUrl || resolvedHeroImage).startsWith('/api/media/')
              }
              sizes="100vw"
              className="object-cover opacity-80"
            />
          </div>

          {/* Subtle Pre-Video Ambient Glow (only while video buffers; never bleeds into playing video) */}
          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
              anyVideoReady ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <div className="animate-hero-sweep absolute -inset-y-20 left-1/4 w-2/3 bg-[radial-gradient(ellipse_at_center,rgba(223,192,114,0.28),rgba(181,154,91,0.12)_46%,transparent_72%)] blur-2xl" />
            <div className="animate-ambient-glow absolute -left-24 top-8 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(223,192,114,0.22),transparent_70%)] blur-3xl" />
          </div>

          {/* Primary Firebase / Google Drive Hero Video */}
          {hasConfiguredVideo && (
            <video
              ref={primaryVideoRef}
              key={resolvedVideoUrl}
              src={resolvedVideoUrl}
              poster={resolvedPosterUrl || undefined}
              preload="auto"
              autoPlay
              muted={muted}
              loop
              playsInline
              onLoadedData={() => {
                setPrimaryVideoFailed(false);
                setPrimaryVideoReady(true);
                primaryVideoRef.current?.play().catch(() => {});
              }}
              onCanPlay={() => {
                setPrimaryVideoFailed(false);
                setPrimaryVideoReady(true);
                primaryVideoRef.current?.play().catch(() => {});
              }}
              onPlaying={() => {
                setPrimaryVideoFailed(false);
                setPrimaryVideoReady(true);
              }}
              onError={() => {
                setPrimaryVideoReady(false);
                setPrimaryVideoFailed(true);
              }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                activePrimaryReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {/* Local fallback video ONLY when NO hero video is configured in Firebase */}
          {shouldUseFallbackVideo && (
            <video
              ref={fallbackVideoRef}
              src={LOCAL_FALLBACK_HERO_VIDEO}
              poster={resolvedPosterUrl || undefined}
              preload="auto"
              autoPlay
              muted={muted}
              loop
              playsInline
              onLoadedData={() => setFallbackVideoReady(true)}
              onCanPlay={() => setFallbackVideoReady(true)}
              onPlaying={() => setFallbackVideoReady(true)}
              onError={() => {
                setFallbackVideoReady(false);
                setFallbackVideoFailed(true);
              }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
                activeFallbackReady ? 'opacity-100' : 'opacity-0'
              }`}
            />
          )}

          {/* Clean edge scrim: keeps foreground text readable without dimming video sharpness/clarity */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0A]/50 via-[#0B0B0A]/15 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0A]/35 via-transparent to-transparent" />
        </div>
      </div>

      {/* Editorial Foreground — every element is editable & hideable from Admin Dashboard */}
      <div className="rca-container relative z-10 py-16 md:py-24">
        <div className="max-w-3xl space-y-5 sm:space-y-7">
          {eyebrow && (
            <div className="animate-hero-in inline-flex items-center gap-2 rounded-full border border-[#DFC072]/45 bg-black/40 px-3.5 py-1.5 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-[#DFC072] shrink-0" aria-hidden="true" />
              <p className="font-ui text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#DFC072]">
                {eyebrow}
              </p>
            </div>
          )}

          {headline && (
            <h1
              className="animate-hero-in-delay-1 font-display text-4xl sm:text-6xl lg:text-[4.75rem] leading-[1.06] tracking-[-0.015em] text-white"
              style={{ textShadow: '0 4px 28px rgba(0,0,0,0.5)' }}
            >
              {headline}
            </h1>
          )}

          {subheadline && (
            <p
              className="animate-hero-in-delay-2 text-sm sm:text-lg leading-relaxed text-stone-100/95 max-w-xl"
              style={{ textShadow: '0 2px 16px rgba(0,0,0,0.5)' }}
            >
              {subheadline}
            </p>
          )}

          {(ctaLabel || secondaryCtaLabel) && (
            <div className="animate-hero-in-delay-2 flex flex-wrap items-center gap-3.5 pt-2">
              {ctaLabel && (
                <Link
                  href={ctaHref}
                  className="inline-flex items-center gap-2.5 rounded-full border border-[#DFC072] bg-[#DFC072] px-6 sm:px-8 py-3.5 sm:py-4 font-ui text-[11px] sm:text-xs uppercase tracking-[0.18em] text-[#1A1A1A] font-semibold shadow-lg hover:bg-white hover:border-white transition-all"
                >
                  <span>{ctaLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
              {secondaryCtaLabel && (
                <Link
                  href={secondaryCtaHref}
                  className="inline-flex items-center gap-2 rounded-full border border-white/45 bg-black/35 backdrop-blur-md px-5 sm:px-7 py-3.5 sm:py-4 font-ui text-[11px] sm:text-xs uppercase tracking-[0.18em] text-white hover:border-[#DFC072] hover:text-[#DFC072] transition-all"
                >
                  <span>{secondaryCtaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              )}
            </div>
          )}

          {highlights.length > 0 && (
            <div className="animate-hero-in-delay-2 pt-2 flex flex-wrap items-center gap-2">
              {highlights.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/20 bg-black/35 px-3 py-1 text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.14em] text-stone-200 backdrop-blur-sm"
                >
                  {item}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom utility strip */}
      {(hasBottomLeftPill || anyVideoReady) && (
        <div className="absolute bottom-4 sm:bottom-6 inset-x-0 z-20 pointer-events-none">
          <div className="rca-container flex flex-wrap items-center justify-between gap-2.5">
            {hasBottomLeftPill ? (
              <Link
                href={atelierLinkHref}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-3.5 py-2 text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.14em] text-stone-100 backdrop-blur-md hover:border-[#DFC072] hover:text-[#DFC072] transition-colors"
              >
                {atelierLabel && <span>{atelierLabel}</span>}
                {atelierLabel && atelierLinkText && (
                  <span className="text-[#DFC072]" aria-hidden="true">·</span>
                )}
                {atelierLinkText && <span className="text-[#DFC072]">{atelierLinkText}</span>}
              </Link>
            ) : (
              <span />
            )}

            {anyVideoReady && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute hero studio video' : 'Mute hero studio video'}
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/30 bg-black/50 px-3.5 py-2 text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.14em] text-white backdrop-blur-md hover:border-[#DFC072] transition-colors"
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                <span>{muted ? 'Sound Off' : 'Sound On'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
