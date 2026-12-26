'use client';

import React, { useEffect, useState } from 'react';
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
}: StudioPreloaderProps) {
  const pathname = usePathname();
  const [phase, setPhase] = useState<'visible' | 'fading' | 'done'>('done');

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

    setPhase('visible');

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, 1750);

    const doneTimer = window.setTimeout(() => {
      setPhase('done');
    }, 2400);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [pathname]);

  if (phase === 'done') return null;

  const resolvedName = brandName?.trim() || 'Richa Chandrawanshi Arts';
  const brandLogo = resolveBrandLogo(brandLogoUrl);

  return (
    <div
      role="status"
      aria-label={`Loading ${resolvedName}`}
      aria-hidden={phase === 'fading'}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#0B1210] px-6 text-[#F8F5EF] transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        phase === 'fading'
          ? 'opacity-0 scale-[1.03] pointer-events-none'
          : 'opacity-100 scale-100'
      }`}
    >
      {/* Ambient Luxury Gallery Aura */}
      <div className="pointer-events-none absolute h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(223,192,114,0.16),rgba(40,88,78,0.18)_45%,transparent_72%)] blur-3xl animate-[rcaAuraPulse_2.4s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(5,8,7,0.72)_100%)]" />

      {/* Subtle Museum Frame Corner Brackets */}
      <div className="pointer-events-none absolute inset-6 sm:inset-10 animate-[rcaFrameIn_900ms_cubic-bezier(0.22,1,0.36,1)_both]">
        <span className="absolute left-0 top-0 h-8 w-8 border-l border-t border-[#DFC072]/45" />
        <span className="absolute right-0 top-0 h-8 w-8 border-r border-t border-[#DFC072]/45" />
        <span className="absolute bottom-0 left-0 h-8 w-8 border-b border-l border-[#DFC072]/45" />
        <span className="absolute bottom-0 right-0 h-8 w-8 border-b border-r border-[#DFC072]/45" />
      </div>

      {/* Centerpiece Showcase Built Directly Around Full RCA Logo (logo.png artwork, transparent bg) */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-xl w-full space-y-7">
        <div className="relative inline-flex items-center justify-center px-4 py-3 overflow-hidden">
          {/* Brush-Stroke Left-to-Right Reveal of the Real RCA Paintbrush Logo */}
          <div className="animate-[rcaLogoPaint_1.25s_cubic-bezier(0.22,1,0.36,1)_both]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={brandLogo.darkSrc}
              alt={resolvedName}
              className={
                brandLogo.isCustom
                  ? 'h-24 sm:h-32 w-auto max-w-[300px] sm:max-w-[380px] object-contain drop-shadow-[0_12px_36px_rgba(0,0,0,0.65)]'
                  : 'w-[240px] sm:w-[340px] md:w-[410px] h-auto object-contain drop-shadow-[0_10px_40px_rgba(223,192,114,0.18)]'
              }
            />
          </div>

          {/* Diagonal Champagne-Gold Light Sweep Across the Monogram */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 skew-x-[-22deg] bg-gradient-to-r from-transparent via-[#DFC072]/35 to-transparent animate-[rcaGoldSweep_1.45s_cubic-bezier(0.4,0,0.2,1)_350ms_both]"
          />
        </div>

        {/* Center-Out Expanding Hairline Rule */}
        <div className="w-44 sm:w-64 h-[1px] bg-white/10 overflow-hidden">
          <div className="h-full w-full origin-center bg-gradient-to-r from-transparent via-[#DFC072] to-transparent animate-[rcaLineDraw_1.4s_cubic-bezier(0.22,1,0.36,1)_150ms_both]" />
        </div>

        {/* Studio Tagline */}
        <p className="font-ui text-[10px] sm:text-[11px] uppercase tracking-[0.38em] text-[#DFC072]/90 animate-[rcaTaglineIn_900ms_cubic-bezier(0.22,1,0.36,1)_550ms_both]">
          {brandTagline || 'Resin & Mixed-Media Studio'}
        </p>
      </div>

      <style jsx>{`
        @keyframes rcaLogoPaint {
          0% {
            opacity: 0;
            clip-path: inset(0 100% 0 0);
            transform: scale(1.045) translateY(8px);
            filter: brightness(0.75);
          }
          30% {
            opacity: 1;
          }
          100% {
            opacity: 1;
            clip-path: inset(0 0% 0 0);
            transform: scale(1) translateY(0);
            filter: brightness(1);
          }
        }
        @keyframes rcaGoldSweep {
          0% {
            transform: translateX(0%) skewX(-22deg);
            opacity: 0;
          }
          25% {
            opacity: 1;
          }
          100% {
            transform: translateX(420%) skewX(-22deg);
            opacity: 0;
          }
        }
        @keyframes rcaLineDraw {
          0% {
            transform: scaleX(0);
            opacity: 0.2;
          }
          100% {
            transform: scaleX(1);
            opacity: 1;
          }
        }
        @keyframes rcaTaglineIn {
          0% {
            opacity: 0;
            transform: translateY(10px);
            letter-spacing: 0.5em;
          }
          100% {
            opacity: 1;
            transform: translateY(0);
            letter-spacing: 0.38em;
          }
        }
        @keyframes rcaFrameIn {
          0% {
            opacity: 0;
            transform: scale(1.03);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }
        @keyframes rcaAuraPulse {
          0%,
          100% {
            opacity: 0.7;
            transform: scale(0.95);
          }
          50% {
            opacity: 1;
            transform: scale(1.08);
          }
        }
      `}</style>
    </div>
  );
}
