'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Play, X } from 'lucide-react';
import type { InstagramReelItem } from '@/types/rca';
import { parseInstagramReel } from '@/lib/instagram';
import { resolveMediaUrl } from '@/lib/mediaUrl';

interface ReelsStripProps {
  reels: InstagramReelItem[];
  instagramUrl: string;
  instagramHandle: string;
  eyebrow?: string;
  title?: string;
}

interface ResolvedReelMedia {
  streamUrl: string | null;
  mp4Url: string | null;
  posterUrl: string | null;
}

function normalizeReelExternalUrl(raw: string | undefined | null, fallback: string): string {
  const clean = (raw || '').trim();
  if (!clean) return fallback;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (clean.includes('instagram.com')) return `https://${clean.replace(/^\/+/, '')}`;
  return fallback;
}

function getInstagramProfileEmbedUrl(raw: string | undefined | null): string | null {
  const clean = (raw || '').trim();
  const match = clean.match(/instagram\.com\/([A-Za-z0-9._]+)\/?(?:\?.*)?$/i);
  if (!match?.[1]) return null;
  const user = match[1];
  if (['reel', 'reels', 'p', 'tv', 'explore', 'accounts'].includes(user.toLowerCase())) {
    return null;
  }
  return `https://www.instagram.com/${user}/embed`;
}

export function ReelsStrip({
  reels,
  instagramUrl,
  instagramHandle,
  eyebrow = 'Instagram Reels',
  title = 'Atelier Motion & Studio Clips',
}: ReelsStripProps) {
  const activeReels = useMemo(
    () =>
      [...reels]
        .filter((r) => r.active !== false)
        .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [reels]
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [autoScroll, setAutoScroll] = useState(true);
  const [isUserInteracting, setIsUserInteracting] = useState(false);
  const [resolvedMap, setResolvedMap] = useState<Record<string, ResolvedReelMedia>>({});
  const [videoErrorIds, setVideoErrorIds] = useState<Record<string, boolean>>({});
  const [unmutedIds, setUnmutedIds] = useState<Record<string, boolean>>({});
  const [modalReel, setModalReel] = useState<InstagramReelItem | null>(null);

  // Only resolve profile-level links (where there is no specific post/reel shortcode to embed in iframe)
  useEffect(() => {
    let cancelled = false;
    const toResolve = activeReels.filter((r) => {
      if (r.videoUrl || resolvedMap[r.id]) return false;
      const parsed = parseInstagramReel(r.reelUrl || '');
      return Boolean(
        (r.reelUrl || '').includes('instagram.com') &&
          !parsed.isDirectVideo &&
          !parsed.isSpecificPost
      );
    });

    if (toResolve.length === 0) return;

    toResolve.forEach((reel) => {
      const idx = activeReels.findIndex((x) => x.id === reel.id);
      const targetUrl = reel.reelUrl;
      if (!targetUrl) return;
      fetch(
        `/api/instagram/resolve?url=${encodeURIComponent(targetUrl)}&idx=${Math.max(0, idx)}`
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((data: ResolvedReelMedia | null) => {
          if (cancelled || !data) return;
          if (!data.streamUrl && !data.mp4Url && !data.posterUrl) return;
          setResolvedMap((prev) => ({
            ...prev,
            [reel.id]: {
              streamUrl: data.streamUrl || null,
              mp4Url: data.mp4Url || null,
              posterUrl: data.posterUrl || null,
            },
          }));
        })
        .catch(() => {});
    });

    return () => {
      cancelled = true;
    };
  }, [activeReels, resolvedMap]);

  // Ensure muted autoplay videos start playing reliably
  useEffect(() => {
    const container = trackRef.current;
    if (!container) return;

    const tryPlayAll = () => {
      const videos = Array.from(container.querySelectorAll('video'));
      for (const vid of videos) {
        if (vid.paused) {
          vid.play().catch(() => {});
        }
      }
    };

    tryPlayAll();

    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const vid = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) {
            vid.play().catch(() => {});
          }
        }
      },
      { threshold: 0.15 }
    );

    const videos = Array.from(container.querySelectorAll('video'));
    for (const vid of videos) observer.observe(vid);

    return () => observer.disconnect();
  }, [activeReels, resolvedMap, autoScroll]);

  // Smooth continuous right-to-left horizontal auto-scroll marquee via requestAnimationFrame
  useEffect(() => {
    const hasUnmuted = Object.values(unmutedIds).some(Boolean);
    if (!autoScroll || isUserInteracting || hasUnmuted || modalReel || activeReels.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(48, now - lastTime);
      lastTime = now;
      const track = trackRef.current;
      if (track) {
        const halfWidth = track.scrollWidth / 2;
        if (halfWidth > 0) {
          track.scrollLeft += (dt / 1000) * 38;
          if (track.scrollLeft >= halfWidth) {
            track.scrollLeft -= halfWidth;
          }
        }
      }
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [autoScroll, isUserInteracting, unmutedIds, modalReel, activeReels.length]);

  if (activeReels.length === 0) return null;

  const displayReels =
    autoScroll && activeReels.length > 0 ? [...activeReels, ...activeReels] : activeReels;

  const scrollStep = (direction: -1 | 1) => {
    const track = trackRef.current;
    const nextIdx = (activeIdx + direction + activeReels.length) % activeReels.length;
    setActiveIdx(nextIdx);
    if (track) {
      track.scrollBy({ left: direction * 320, behavior: 'smooth' });
    }
  };

  const scrollToIndex = (index: number) => {
    const bounded = (index + activeReels.length) % activeReels.length;
    setActiveIdx(bounded);
    const track = trackRef.current;
    if (track) {
      const card = track.children[bounded] as HTMLElement | undefined;
      if (card) {
        track.scrollTo({
          left: Math.max(0, card.offsetLeft - 16),
          behavior: 'smooth',
        });
      }
    }
  };

  const toggleMute = (id: string) => {
    setUnmutedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const modalParsed = modalReel ? parseInstagramReel(modalReel.reelUrl || '') : null;
  const modalResolved = modalReel ? resolvedMap[modalReel.id] : undefined;
  const modalExplicitVideo = modalReel
    ? resolveMediaUrl(modalReel.videoUrl) ||
      (modalParsed?.isDirectVideo ? resolveMediaUrl(modalParsed.canonicalUrl || modalReel.reelUrl) : null)
    : null;
  const modalVideoUrl =
    modalExplicitVideo ||
    (!modalParsed?.isSpecificPost ? modalResolved?.streamUrl || modalResolved?.mp4Url || null : null);
  const modalPosterUrl = modalReel
    ? modalResolved?.posterUrl || resolveMediaUrl(modalReel.thumbnailUrl) || undefined
    : undefined;
  const modalProfileEmbed = modalReel ? getInstagramProfileEmbedUrl(modalReel.reelUrl) : null;
  const modalIframeUrl = modalParsed?.embedUrl || modalProfileEmbed;
  const modalVideoFailed = modalReel ? Boolean(videoErrorIds[modalReel.id]) : false;

  return (
    <section
      className="relative overflow-hidden border-y border-black/10 bg-[#0B0B0A] py-16 text-[#F5F2EB] dark:border-white/10 sm:py-20"
      onMouseEnter={() => setIsUserInteracting(true)}
      onMouseLeave={() => setIsUserInteracting(false)}
      onTouchStart={() => setIsUserInteracting(true)}
      onTouchEnd={() => setIsUserInteracting(false)}
    >
      {/* Subtle studio spotlight radial */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-[#C8A45D]/10 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-6 lg:px-10">
        {/* Header bar */}
        <div className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-block h-2 w-2 rounded-full bg-[#C8A45D] shadow-[0_0_10px_#C8A45D]" />
              <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#C8A45D]">
                {eyebrow}
              </p>
            </div>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-[#F5F2EB] sm:text-4xl">
              {title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setAutoScroll((v) => !v)}
              className={`rounded-full border px-3.5 py-1.5 text-[11px] uppercase tracking-[0.16em] transition ${
                autoScroll
                  ? 'border-[#C8A45D]/60 bg-[#C8A45D]/15 text-[#F5F2EB]'
                  : 'border-white/15 bg-white/5 text-white/65 hover:text-white'
              }`}
            >
              {autoScroll ? 'Auto-Scroll: On' : 'Auto-Scroll: Paused'}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Scroll reels left"
                onClick={() => scrollStep(-1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#C8A45D] hover:text-[#C8A45D]"
              >
                <span aria-hidden className="text-sm">
                  &larr;
                </span>
              </button>
              <button
                type="button"
                aria-label="Scroll reels right"
                onClick={() => scrollStep(1)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition hover:border-[#C8A45D] hover:text-[#C8A45D]"
              >
                <span aria-hidden className="text-sm">
                  &rarr;
                </span>
              </button>
            </div>

            <a
              href={instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="rounded-full border border-[#C8A45D]/50 bg-[#C8A45D]/10 px-4 py-1.5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#E6C77E] transition hover:bg-[#C8A45D] hover:text-[#0B0B0A]"
            >
              {instagramHandle} &nearr;
            </a>
          </div>
        </div>

        {/* Continuous Right-to-Left Reels Track */}
        <div
          ref={trackRef}
          className="no-scrollbar flex gap-5 overflow-x-auto pb-4"
        >
          {displayReels.map((reel, renderIdx) => {
            const baseIdx = renderIdx % activeReels.length;
            const parsed = parseInstagramReel(reel.reelUrl || '');
            const resolved = resolvedMap[reel.id];
            const explicitVideo =
              resolveMediaUrl(reel.videoUrl) ||
              (parsed.isDirectVideo ? parsed.canonicalUrl || reel.reelUrl : null);
            const fallbackResolvedVideo = resolved?.streamUrl || resolved?.mp4Url || null;
            const candidateVideo = explicitVideo || (!parsed.isSpecificPost ? fallbackResolvedVideo : null);
            const posterSrc = resolved?.posterUrl || resolveMediaUrl(reel.thumbnailUrl) || undefined;
            const hasPlayableVideo = Boolean(candidateVideo && !videoErrorIds[reel.id]);
            const showIframe = Boolean(!hasPlayableVideo && parsed.isSpecificPost && parsed.embedUrl);
            const isActive = baseIdx === activeIdx;
            const isUnmuted = Boolean(unmutedIds[reel.id]);

            return (
              <article
                key={`${reel.id}-${renderIdx}`}
                onClick={() => setActiveIdx(baseIdx)}
                className={`group relative w-[280px] shrink-0 overflow-hidden rounded-2xl border bg-[#141412] transition-all duration-300 sm:w-[310px] ${
                  isActive
                    ? 'border-[#C8A45D]/80 shadow-[0_20px_50px_-15px_rgba(200,164,93,0.28)]'
                    : 'border-white/10 opacity-95 hover:border-[#C8A45D]/50 hover:opacity-100'
                }`}
              >
                {/* 9:16 Video / Instagram Iframe Stage */}
                <div className="relative aspect-[9/16] w-full overflow-hidden bg-[#0E0E0D]">
                  {hasPlayableVideo && candidateVideo ? (
                    <>
                      <video
                        src={candidateVideo}
                        poster={posterSrc}
                        autoPlay
                        muted={!isUnmuted}
                        loop
                        playsInline
                        preload="auto"
                        onLoadedData={(e) => {
                          e.currentTarget.play().catch(() => {});
                        }}
                        onError={() =>
                          setVideoErrorIds((prev) => ({ ...prev, [reel.id]: true }))
                        }
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleMute(reel.id);
                        }}
                        aria-label={isUnmuted ? 'Mute reel audio' : 'Unmute reel audio'}
                        className="absolute right-3 top-4 z-20 rounded-full border border-white/25 bg-black/65 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-md transition hover:border-[#C8A45D] hover:text-[#E6C77E]"
                      >
                        {isUnmuted ? 'Sound On' : 'Muted'}
                      </button>
                    </>
                  ) : showIframe && parsed.embedUrl ? (
                    <iframe
                      src={parsed.embedUrl}
                      title={reel.title || `Instagram Reel ${baseIdx + 1}`}
                      className="h-full w-full border-0 bg-white"
                      allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                      allowFullScreen
                      loading="lazy"
                    />
                  ) : posterSrc ? (
                    <img
                      src={posterSrc}
                      alt={reel.title || 'RCA Studio Reel'}
                      className="h-full w-full object-cover opacity-90 animate-ken-burns"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#1C1B17] via-[#121210] to-[#0A0A09] p-6 text-center">
                      <span className="rounded-full border border-[#C8A45D]/40 bg-[#C8A45D]/10 px-3 py-1 text-[10px] uppercase tracking-[0.2em] text-[#C8A45D]">
                        RCA Studio
                      </span>
                      <p className="mt-3 font-serif text-lg text-[#F5F2EB]">
                        {reel.title || 'Studio Reel'}
                      </p>
                    </div>
                  )}

                  {!showIframe && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/92 via-black/55 to-transparent p-4 pt-12">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-[#C8A45D]">
                          {hasPlayableVideo ? 'Auto-Playing Reel' : 'Studio Highlight'}
                        </span>
                        <span className="text-[10px] text-white/50">
                          {String(baseIdx + 1).padStart(2, '0')} /{' '}
                          {String(activeReels.length).padStart(2, '0')}
                        </span>
                      </div>

                      <h3 className="mt-1 line-clamp-1 font-serif text-base text-[#F5F2EB]">
                        {reel.title}
                      </h3>

                      {reel.caption && (
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/70">
                          {reel.caption}
                        </p>
                      )}

                      <div className="pointer-events-auto mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setModalReel(reel);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-[10px] uppercase tracking-[0.14em] text-white transition hover:border-[#C8A45D] hover:text-[#E6C77E]"
                        >
                          <Play className="h-2.5 w-2.5" />
                          <span>Watch</span>
                        </button>
                        <a
                          href={normalizeReelExternalUrl(reel.reelUrl, instagramUrl)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="rounded-full border border-[#C8A45D]/40 bg-[#C8A45D]/15 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#E6C77E] transition hover:bg-[#C8A45D] hover:text-[#0B0B0A]"
                        >
                          Instagram &nearr;
                        </a>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer strip below iframe so title, expand-player, & external link stay clear */}
                {showIframe && (
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#141412] px-3.5 py-2.5 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-serif text-sm text-[#F5F2EB]">{reel.title}</p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setModalReel(reel);
                        }}
                        title="Expand reel player"
                        className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/5 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em] text-white hover:border-[#C8A45D] hover:text-[#E6C77E]"
                      >
                        <Maximize2 className="h-2.5 w-2.5" />
                        <span>Expand</span>
                      </button>
                      <a
                        href={normalizeReelExternalUrl(reel.reelUrl, instagramUrl)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="rounded-full border border-[#C8A45D]/40 bg-[#C8A45D]/15 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-[#E6C77E] transition hover:bg-[#C8A45D] hover:text-[#0B0B0A]"
                      >
                        Open &nearr;
                      </a>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        {/* Carousel dots */}
        {activeReels.length > 1 && (
          <div className="mt-5 flex items-center justify-center gap-2">
            {activeReels.map((reel, idx) => (
              <button
                key={reel.id}
                type="button"
                aria-label={`Jump to reel ${idx + 1}`}
                onClick={() => scrollToIndex(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === activeIdx
                    ? 'w-7 bg-[#C8A45D]'
                    : 'w-2 bg-white/25 hover:bg-white/50'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Dedicated 9:16 Iframe / Video Lightbox Player Modal */}
      {modalReel && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setModalReel(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[400px] overflow-hidden rounded-2xl border border-[#C8A45D]/50 bg-[#141412] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div className="min-w-0">
                <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[#C8A45D]">
                  Instagram Reel Player
                </p>
                <p className="truncate font-serif text-base text-white">{modalReel.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setModalReel(null)}
                aria-label="Close reel modal"
                className="rounded-full border border-white/15 p-1.5 text-white/75 hover:border-[#C8A45D] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-[9/16] w-full bg-black">
              {modalVideoUrl && !modalVideoFailed ? (
                <video
                  src={modalVideoUrl}
                  poster={modalPosterUrl}
                  controls
                  autoPlay
                  playsInline
                  onError={() => {
                    if (modalReel) {
                      setVideoErrorIds((prev) => ({ ...prev, [modalReel.id]: true }));
                    }
                  }}
                  className="h-full w-full bg-black object-contain"
                />
              ) : modalIframeUrl ? (
                <iframe
                  src={modalIframeUrl}
                  title={modalReel.title}
                  className="h-full w-full border-0 bg-white"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-white/75 space-y-4">
                  <p>Unable to embed this URL directly.</p>
                  <a
                    href={normalizeReelExternalUrl(modalReel.reelUrl, instagramUrl)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-[#C8A45D] bg-[#C8A45D] px-5 py-2 text-xs font-medium uppercase tracking-[0.16em] text-[#111111]"
                  >
                    Open on Instagram &nearr;
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
