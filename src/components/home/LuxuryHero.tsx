'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { SiteSettingsHome } from '@/types/rca';
import { resolveMediaUrl } from '@/lib/mediaUrl';

const LOCAL_FALLBACK_HERO_VIDEO = '/hero/video.mp4';

export function LuxuryHero({ settings }: { settings: SiteSettingsHome }) {
  const [muted, setMuted] = useState(true);
  const [primaryVideoReady, setPrimaryVideoReady] = useState(false);
  const [primaryVideoFailed, setPrimaryVideoFailed] = useState(false);
  const [fallbackVideoReady, setFallbackVideoReady] = useState(false);
  const [fallbackVideoFailed, setFallbackVideoFailed] = useState(false);
  const primaryVideoRef = useRef<HTMLVideoElement | null>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);

  const resolvedVideoUrl = resolveMediaUrl(settings.heroVideoUrl);
  const resolvedPosterUrl = resolveMediaUrl(settings.heroVideoPoster || settings.heroImage);
  const resolvedHeroImage = resolveMediaUrl(settings.heroImage) || '/images/gallery-hero.svg';
  const hasConfiguredVideo = Boolean(resolvedVideoUrl && resolvedVideoUrl.trim().length > 0);
  const isSameAsFallback = resolvedVideoUrl === LOCAL_FALLBACK_HERO_VIDEO;
  const showFallbackVideo = !isSameAsFallback && !fallbackVideoFailed;
  const activePrimaryReady = hasConfiguredVideo && primaryVideoReady && !primaryVideoFailed;
  const activeFallbackReady = showFallbackVideo && fallbackVideoReady;
  const anyVideoReady = activePrimaryReady || activeFallbackReady;

  useEffect(() => {
    setPrimaryVideoReady(false);
    setPrimaryVideoFailed(false);
    const el = primaryVideoRef.current;
    if (el && el.readyState >= 2) {
      setPrimaryVideoReady(true);
    }
  }, [resolvedVideoUrl]);

  useEffect(() => {
    const fb = fallbackVideoRef.current;
    if (fb && fb.readyState >= 2) {
      setFallbackVideoReady(true);
    }
  }, []);

  useEffect(() => {
    const fb = fallbackVideoRef.current;
    if (!fb) return;
    if (activePrimaryReady) {
      fb.pause();
    } else if (!fallbackVideoFailed) {
      fb.play().catch(() => {});
    }
  }, [activePrimaryReady, fallbackVideoFailed]);

  return (
    <section className="relative overflow-hidden bg-[#141413] text-white min-h-[82vh] sm:min-h-[88vh] flex items-center border-b border-[#2C2923]">
      {/* Fixed Parallax Viewport Layer Clipped to Hero Bounds: Hero backdrop stays pinned while site scrolls over it */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-hidden [clip-path:inset(0)]"
      >
        <div className="fixed inset-0 h-screen w-full overflow-hidden">
          <div className="relative h-full w-full animate-ken-burns">
            <Image
              src={resolvedPosterUrl || resolvedHeroImage}
              alt={settings.brandName}
              fill
              priority
              unoptimized={
                /^https?:\/\//i.test(resolvedPosterUrl || resolvedHeroImage) ||
                (resolvedPosterUrl || resolvedHeroImage).startsWith('/api/media/')
              }
              sizes="100vw"
              className="object-cover opacity-75"
            />
          </div>

          {/* Captivating Pre-Video Studio Animation Layer (visible immediately until video plays) */}
          <div
            className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
              anyVideoReady ? 'opacity-0' : 'opacity-100'
            }`}
          >
            {/* Moving Champagne-Gold Light Ribbon */}
            <div className="animate-hero-sweep absolute -inset-y-20 left-1/4 w-2/3 bg-[radial-gradient(ellipse_at_center,rgba(223,192,114,0.38),rgba(181,154,91,0.16)_46%,transparent_72%)] blur-2xl" />
            <div className="animate-ambient-glow absolute -left-24 top-8 h-[380px] w-[380px] rounded-full bg-[radial-gradient(circle,rgba(223,192,114,0.34),transparent_70%)] blur-3xl" />
            <div
              className="animate-ambient-glow absolute right-[-40px] bottom-[-40px] h-[440px] w-[440px] rounded-full bg-[radial-gradient(circle,rgba(46,91,74,0.44),transparent_70%)] blur-3xl"
              style={{ animationDelay: '2.2s' }}
            />

            {/* Animated Sacred Lotus & Orbital Rings Artwork */}
            <svg
              viewBox="0 0 420 420"
              className="animate-hero-orbit absolute right-1/2 translate-x-1/2 md:translate-x-0 md:right-[6%] top-1/2 -translate-y-1/2 h-[300px] w-[300px] sm:h-[380px] sm:w-[380px] lg:h-[440px] lg:w-[440px] opacity-55"
            >
              <circle cx="210" cy="210" r="185" fill="none" stroke="#DFC072" strokeWidth="0.9" strokeDasharray="8 10" />
              <circle cx="210" cy="210" r="145" fill="none" stroke="#DFC072" strokeWidth="1" strokeOpacity="0.7" />
              <circle cx="210" cy="210" r="96" fill="none" stroke="#F5F2EB" strokeWidth="0.8" strokeDasharray="4 8" />
              <ellipse cx="210" cy="210" rx="176" ry="76" transform="rotate(24 210 210)" fill="none" stroke="#DFC072" strokeWidth="0.9" />
              <ellipse cx="210" cy="210" rx="176" ry="76" transform="rotate(-24 210 210)" fill="none" stroke="#DFC072" strokeWidth="0.9" />
              <ellipse cx="210" cy="210" rx="176" ry="76" transform="rotate(90 210 210)" fill="none" stroke="#DFC072" strokeWidth="0.6" strokeOpacity="0.65" />
              <circle cx="210" cy="25" r="4" fill="#DFC072" />
              <circle cx="210" cy="395" r="4" fill="#DFC072" />
            </svg>
          </div>

          {/* Instant local fallback video (/hero/video.mp4) plays immediately while Drive video loads */}
          {showFallbackVideo && (
            <video
              ref={fallbackVideoRef}
              src={LOCAL_FALLBACK_HERO_VIDEO}
              poster={resolvedPosterUrl}
              preload="auto"
              autoPlay
              muted={muted || activePrimaryReady}
              loop
              playsInline
              onLoadedData={() => setFallbackVideoReady(true)}
              onCanPlay={() => setFallbackVideoReady(true)}
              onPlaying={() => setFallbackVideoReady(true)}
              onError={() => {
                setFallbackVideoReady(false);
                setFallbackVideoFailed(true);
              }}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                activeFallbackReady && !activePrimaryReady ? 'opacity-95' : 'opacity-0'
              }`}
            />
          )}

          {/* Primary configured / Google Drive Hero Video crossfades in once loaded */}
          {hasConfiguredVideo && (
            <video
              ref={primaryVideoRef}
              key={resolvedVideoUrl}
              src={resolvedVideoUrl}
              poster={resolvedPosterUrl}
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
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${
                activePrimaryReady ? 'opacity-95' : 'opacity-0'
              }`}
            />
          )}

          {/* Lightweight edge scrim so foreground text stays legible */}
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0B0A]/60 via-[#0B0B0A]/25 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0B0A]/60 via-transparent to-[#0B0B0A]/25" />
        </div>
      </div>

      {/* Editorial Foreground */}
      <div className="rca-container relative z-10 py-16 md:py-24">
        <div className="max-w-3xl space-y-5 sm:space-y-7">
          <div className="animate-hero-in inline-flex items-center gap-2 rounded-full border border-[#DFC072]/45 bg-black/40 px-3.5 py-1.5 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#DFC072] shrink-0" aria-hidden="true" />
            <p className="font-ui text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#DFC072]">
              {settings.heroEyebrow}
            </p>
          </div>

          <h1
            className="animate-hero-in-delay-1 font-display text-4xl sm:text-6xl lg:text-[4.75rem] leading-[1.05] tracking-[-0.015em] text-white"
            style={{ textShadow: '0 4px 28px rgba(0,0,0,0.45)' }}
          >
            {settings.heroHeadline || 'Art that becomes part of your space'}
          </h1>

          <p
            className="animate-hero-in-delay-2 text-sm sm:text-lg leading-relaxed text-stone-100/95 max-w-xl"
            style={{ textShadow: '0 2px 16px rgba(0,0,0,0.45)' }}
          >
            {settings.heroSubheadline ||
              'Original resin and mixed-media works, bespoke commissions, and intimate studio workshops by Richa Chandrawanshi.'}
          </p>

          <div className="animate-hero-in-delay-2 flex flex-wrap items-center gap-3.5 pt-2">
            <Link
              href={settings.heroCtaHref || '/artworks'}
              className="inline-flex items-center gap-2.5 rounded-full border border-[#DFC072] bg-[#DFC072] px-6 sm:px-8 py-3.5 sm:py-4 font-ui text-[11px] sm:text-xs uppercase tracking-[0.18em] text-[#1A1A1A] font-semibold shadow-lg hover:bg-white hover:border-white transition-all"
            >
              <span>{settings.heroCtaLabel || 'EXPLORE ARTWORKS'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href={settings.heroSecondaryCtaHref || '/custom-artworks'}
              className="inline-flex items-center gap-2 rounded-full border border-white/45 bg-black/35 backdrop-blur-md px-5 sm:px-7 py-3.5 sm:py-4 font-ui text-[11px] sm:text-xs uppercase tracking-[0.18em] text-white hover:border-[#DFC072] hover:text-[#DFC072] transition-all"
            >
              <span>{settings.heroSecondaryCtaLabel || 'Commission a Piece'}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {settings.heroHighlights?.length > 0 && (
            <div className="animate-hero-in-delay-2 pt-2 flex flex-wrap items-center gap-2">
              {settings.heroHighlights.map((item) => (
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
      <div className="absolute bottom-4 sm:bottom-6 inset-x-0 z-20 pointer-events-none">
        <div className="rca-container flex flex-wrap items-center justify-between gap-2.5">
          {settings.heroAtelierLabel ? (
            <Link
              href={settings.heroAtelierLinkHref || '/artworks'}
              className="pointer-events-auto inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-3.5 py-2 text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.14em] text-stone-100 backdrop-blur-md hover:border-[#DFC072] hover:text-[#DFC072] transition-colors"
            >
              <span>{settings.heroAtelierLabel}</span>
              <span className="text-[#DFC072]">· {settings.heroAtelierLinkText || 'Explore'}</span>
            </Link>
          ) : (
            <span />
          )}

          {(hasConfiguredVideo || showFallbackVideo) && !anyVideoReady && (
            <span className="inline-flex items-center gap-2 rounded-full border border-[#DFC072]/40 bg-black/55 px-3.5 py-1.5 text-[10px] font-ui uppercase tracking-[0.16em] text-[#DFC072] backdrop-blur-md">
              <span className="h-2 w-2 rounded-full bg-[#DFC072] animate-ping" />
              <span>Studio Showcase</span>
            </span>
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
    </section>
  );
}
