'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { LaunchConfig } from '@/types/rca';

interface ComingSoonClientProps {
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  coverImage: string;
  launch: LaunchConfig;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeRemaining(launchAt: string): TimeRemaining | null {
  const target = new Date(launchAt).getTime();
  if (!Number.isFinite(target)) return null;
  const diff = target - Date.now();
  if (diff <= 0) return null;
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  return { days, hours, minutes, seconds };
}

export function ComingSoonClient({
  title,
  subtitle,
  description,
  coverImage,
  launch,
}: ComingSoonClientProps) {
  const hasRealLaunchDate = Boolean(launch.launchAt && launch.countdown);
  const [remaining, setRemaining] = useState<TimeRemaining | null>(null);

  useEffect(() => {
    if (!hasRealLaunchDate || !launch.launchAt) return;
    setRemaining(computeRemaining(launch.launchAt));
    const id = window.setInterval(() => {
      setRemaining(computeRemaining(launch.launchAt!));
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasRealLaunchDate, launch.launchAt]);

  return (
    <div className="py-14 md:py-24 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-6">
          <div className="relative aspect-[4/5] max-w-lg mx-auto border border-[var(--rca-border)] bg-[var(--rca-card)] p-3">
            <div className="relative h-full w-full overflow-hidden bg-[var(--rca-surface-muted)]">
              <Image
                src={launch.teaserMedia[0] || coverImage}
                alt={`${title} teaser preview`}
                fill
                unoptimized={/^https?:\/\//i.test(launch.teaserMedia[0] || coverImage)}
                sizes="(max-width: 1024px) 100vw, 45vw"
                className="object-cover"
              />
              <span className="absolute left-4 top-4 bg-[#111111]/90 border border-[#DFC072]/40 px-3.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.2em] text-[#DFC072]">
                {launch.ribbon || 'Coming Soon'}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-6">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            Upcoming Collection · {subtitle || 'Forthcoming Release'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">{title}</h1>
          <p className="text-base leading-relaxed text-[var(--rca-ink-secondary)]">
            {launch.teaserCopy || description}
          </p>

          {hasRealLaunchDate && remaining && (
            <div className="grid grid-cols-4 gap-3 max-w-md border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 text-center">
              {[
                ['Days', remaining.days],
                ['Hours', remaining.hours],
                ['Mins', remaining.minutes],
                ['Secs', remaining.seconds],
              ].map(([label, val]) => (
                <div key={String(label)}>
                  <p className="font-display text-2xl text-[var(--rca-ink)]">
                    {String(val).padStart(2, '0')}
                  </p>
                  <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]">
                    {label}
                  </p>
                </div>
              ))}
            </div>
          )}

          {!launch.launchAt && (
            <p className="text-xs font-ui uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
              In preparation · Release date to be announced
            </p>
          )}

          <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4 max-w-lg">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">
              Interested in {title}?
            </h2>
            <p className="text-sm text-[var(--rca-ink-secondary)]">
              Explore available works or send us a direct note to discuss dimensions and early preview availability.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/contact" className="rca-btn-primary px-6 py-3 text-xs">
                Send Enquiry Message
              </Link>
              <Link href="/collections/artworks" className="rca-btn-secondary px-6 py-3 text-xs">
                Browse Live Catalogue
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
