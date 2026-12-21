'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { resolveBrandLogo } from '@/lib/mediaUrl';

interface StudioPreloaderProps {
  brandName: string;
  brandTagline: string;
  brandLogoUrl?: string;
  heroVideoUrl?: string;
}

export function StudioPreloader({
  brandName,
  brandTagline,
  brandLogoUrl,
  heroVideoUrl,
}: StudioPreloaderProps) {
  const pathname = usePathname();
  void heroVideoUrl;
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('done');
  const minTimeElapsedRef = useRef(false);
  const videoBufferedRef = useRef(false);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (pathname?.startsWith('/admin')) {
      setPhase('done');
      return;
    }
    try {
      const seen = window.sessionStorage.getItem('rca_intro_seen');
      if (seen === '1') {
        setPhase('done');
        return;
      }
      window.sessionStorage.setItem('rca_intro_seen', '1');
    } catch {
      // Proceed cleanly if sessionStorage is unavailable
    }

    finishedRef.current = false;
    minTimeElapsedRef.current = false;
    videoBufferedRef.current = !heroVideoUrl;
    setPhase('visible');

    const startFadeOut = () => {
      if (finishedRef.current) return;
      finishedRef.current = true;
      setPhase('fading');
      window.setTimeout(() => setPhase('done'), 480);
    };

    const minTimer = window.setTimeout(() => {
      minTimeElapsedRef.current = true;
      if (videoBufferedRef.current) {
        startFadeOut();
      }
    }, 900);

    // Hard cap at 1.4s so visitors see the hero video right away
    const maxTimer = window.setTimeout(() => {
      startFadeOut();
    }, 1400);

    const resolvedName = brandName?.trim() || 'Richa Chandrawanshi Arts';
  const brandLogo = resolveBrandLogo(brandLogoUrl);

  return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(maxTimer);
    };
  }, [pathname, heroVideoUrl]);

  const handleVideoBuffered = () => {
    videoBufferedRef.current = true;
    if (minTimeElapsedRef.current && !finishedRef.current) {
      finishedRef.current = true;
      setPhase('fading');
      window.setTimeout(() => setPhase('done'), 480);
    }
  };

  if (phase === 'done') return null;

  const resolvedName = brandName?.trim() || 'Richa Chandrawanshi Arts';
  const brandLogo = resolveBrandLogo(brandLogoUrl);

  return (
    <div
      aria-hidden={phase === 'fading'}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#0F0F0E] px-6 text-white transition-opacity duration-500 ${
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Only warm fast local fallback here so LuxuryHero owns the single high-priority Drive video stream */}
      <video
        src="/hero/video.mp4"
        preload="auto"
        muted
        playsInline
        onLoadedData={handleVideoBuffered}
        onCanPlayThrough={handleVideoBuffered}
        onError={handleVideoBuffered}
        className="hidden"
      />

      {/* Ambient Radial Studio Glow */}
      <div className="pointer-events-none absolute h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(223,192,114,0.22),transparent_70%)] blur-3xl" />

      <div className="relative flex flex-col items-center text-center max-w-md space-y-6">
        <div className="relative flex h-32 w-32 items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="animate-hero-orbit absolute inset-0 h-full w-full"
          >
            <circle
              cx="60"
              cy="60"
              r="55"
              fill="none"
              stroke="#DFC072"
              strokeWidth="1"
              strokeDasharray="6 7"
            />
            <circle
              cx="60"
              cy="60"
              r="45"
              fill="none"
              stroke="#DFC072"
              strokeOpacity="0.4"
              strokeWidth="0.8"
            />
            <circle cx="60" cy="5" r="2.5" fill="#DFC072" />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={brandLogo.darkSrc}
            alt={resolvedName}
            className={
              brandLogo.isCustom
                ? 'h-16 w-16 rounded-full object-contain border border-[#DFC072]/60 shadow-xl'
                : 'h-14 w-auto max-w-[106px] object-contain drop-shadow-[0_6px_24px_rgba(0,0,0,0.6)]'
            }
          />
        </div>

        <div className="space-y-2">
          <p className="font-ui text-[10px] uppercase tracking-[0.32em] text-[#DFC072]">
            {brandTagline || 'Resin & Mixed-Media Studio'}
          </p>
          {brandLogo.isCustom && (
            <p className="font-display text-3xl sm:text-4xl tracking-[0.04em] text-white">
              {resolvedName}
            </p>
          )}
        </div>

        <div className="w-48 h-[2px] overflow-hidden rounded-full bg-white/15">
          <div className="h-full w-full origin-left bg-gradient-to-r from-[#B59A5B] via-[#DFC072] to-[#FAF8F4] animate-[rcaRevealBar_1.1s_cubic-bezier(0.22,1,0.36,1)_forwards]" />
        </div>
      </div>

      <style jsx>{`
        @keyframes rcaRevealBar {
          0% {
            transform: scaleX(0.06);
          }
          100% {
            transform: scaleX(1);
          }
        }
      `}</style>
    </div>
  );
}
