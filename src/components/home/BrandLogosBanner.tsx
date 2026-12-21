'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { BrandLogoItem } from '@/types/rca';

export function BrandLogosBanner({
  logos,
  heading = 'Trusted Across Collector Homes, Design Studios & Architectural Spaces',
}: {
  logos: BrandLogoItem[];
  heading?: string;
}) {
  const active = logos.filter((l) => l.active).sort((a, b) => a.order - b.order);
  const [highlightIdx, setHighlightIdx] = useState(0);

  useEffect(() => {
    if (active.length <= 1) return;
    const id = window.setInterval(() => {
      setHighlightIdx((i) => (i + 1) % active.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, [active.length]);

  if (active.length === 0) return null;

  const gridColsClass =
    active.length === 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : active.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
      : active.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : active.length % 4 === 0
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';

  return (
    <section
      aria-label="Spaces and collaborations"
      className="relative overflow-hidden border-y border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] py-14 sm:py-16"
    >
      <div className="rca-container">
        <div className="mx-auto max-w-2xl text-center mb-10 space-y-2">
          <div className="inline-flex items-center gap-2">
            <span className="h-px w-6 bg-[var(--rca-gold)]/70" />
            <span className="font-ui text-[10px] uppercase tracking-[0.26em] text-[var(--rca-gold-text)]">
              Studio Presence &amp; Partnerships
            </span>
            <span className="h-px w-6 bg-[var(--rca-gold)]/70" />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)] leading-snug">
            {heading}
          </h2>
          <Link
            href="/collaborations"
            className="inline-block pt-1 font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] underline underline-offset-4 hover:text-[var(--rca-ink)]"
          >
            Collaborate with us →
          </Link>
        </div>

        <div className={`grid ${gridColsClass} gap-4 sm:gap-5`}>
          {active.map((item, idx) => {
            const isHighlighted = idx === highlightIdx;
            return (
              <div
                key={item.id}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border px-6 py-6 text-center transition-all duration-500 ${
                  isHighlighted
                    ? 'border-[var(--rca-gold)] bg-[var(--rca-card)] shadow-[0_14px_34px_-12px_rgba(184,150,62,0.28)] -translate-y-0.5'
                    : 'border-[var(--rca-border)] bg-[var(--rca-card)] hover:border-[var(--rca-gold)]/80 hover:-translate-y-0.5'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--rca-gold)] transition-transform duration-500 origin-left ${
                    isHighlighted ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                  }`}
                />

                <div className="flex items-center justify-center gap-2 mb-3">
                  <span className="font-ui text-[10px] tracking-[0.22em] text-[var(--rca-ink-muted)]">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="h-1 w-1 rounded-full bg-[var(--rca-gold)]" />
                  <span className="inline-block border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                    {item.category}
                  </span>
                </div>

                <p className="font-display text-xl sm:text-2xl text-[var(--rca-ink)] leading-tight group-hover:text-[var(--rca-gold-text)] transition-colors">
                  {item.name}
                </p>

                <span
                  aria-hidden="true"
                  className="mx-auto mt-4 block h-px w-10 bg-[var(--rca-border-strong)] group-hover:w-16 group-hover:bg-[var(--rca-gold)] transition-all duration-300"
                />
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
