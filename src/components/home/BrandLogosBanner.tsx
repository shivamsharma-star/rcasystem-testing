'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import type { BrandLogoItem } from '@/types/rca';
import { resolveMediaUrl } from '@/lib/mediaUrl';

export function isLogoImageUrl(raw?: string | null): boolean {
  const clean = (raw || '').trim();
  if (!clean) return false;
  return (
    clean.startsWith('/api/media/') ||
    clean.startsWith('/images/') ||
    clean.startsWith('data:image/') ||
    /^https?:\/\//i.test(clean)
  );
}

export function BrandLogosBanner({
  logos,
  heading = 'Trusted Across Collector Homes, Design Studios & Architectural Spaces',
}: {
  logos: BrandLogoItem[];
  heading?: string;
}) {
  const active = logos.filter((l) => l.active).sort((a, b) => a.order - b.order);
  const logoItems = active.filter((item) => isLogoImageUrl(item.logoTextOrUrl));
  const categoryItems = active.filter((item) => !isLogoImageUrl(item.logoTextOrUrl));

  const [highlightIdx, setHighlightIdx] = useState(0);
  const [selectedLogo, setSelectedLogo] = useState<BrandLogoItem | null>(null);

  useEffect(() => {
    if (categoryItems.length <= 1) return;
    const id = window.setInterval(() => {
      setHighlightIdx((i) => (i + 1) % categoryItems.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [categoryItems.length]);

  if (active.length === 0) return null;

  const gridColsClass =
    categoryItems.length === 1
      ? 'grid-cols-1 max-w-md mx-auto'
      : categoryItems.length === 2
      ? 'grid-cols-1 sm:grid-cols-2 max-w-3xl mx-auto'
      : categoryItems.length === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : categoryItems.length % 4 === 0
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-5';

  return (
    <section
      aria-label="Spaces and collaborations"
      className="relative overflow-hidden border-y border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] py-14 sm:py-16"
    >
      <div className="rca-container space-y-10">
        <div className="mx-auto max-w-2xl text-center space-y-2.5">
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

        {/* Uploaded SVG / PNG Partner Logo Wall (Monochrome dark-olive -> color on hover) */}
        {logoItems.length > 0 && (
          <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] px-6 py-8 sm:px-10 sm:py-10 shadow-xs">
            <div className="flex flex-wrap items-center justify-center gap-x-10 sm:gap-x-14 gap-y-8">
              {logoItems.map((item) => {
                const logoSrc = resolveMediaUrl(item.logoTextOrUrl);
                const hasModal = Boolean(item.description?.trim());
                const content = (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoSrc}
                      alt={item.name}
                      className="h-8 sm:h-10 w-auto max-w-[160px] object-contain grayscale opacity-75 transition-all duration-300 group-hover:grayscale-0 group-hover:opacity-100 dark:invert dark:opacity-80 dark:group-hover:invert-0 dark:group-hover:opacity-100"
                    />
                    {item.category && (
                      <span className="mt-2 font-ui text-[9px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)] opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                        {item.category}
                      </span>
                    )}
                  </>
                );

                if (hasModal) {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedLogo(item)}
                      className="group flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rca-gold)] rounded-lg px-3 py-2"
                      aria-label={`View collaboration details for ${item.name}`}
                    >
                      {content}
                    </button>
                  );
                }

                return (
                  <Link
                    key={item.id}
                    href={item.projectUrl?.trim() || '/collaborations'}
                    target={/^https?:\/\//i.test(item.projectUrl || '') ? '_blank' : undefined}
                    rel={
                      /^https?:\/\//i.test(item.projectUrl || '')
                        ? 'noopener noreferrer'
                        : undefined
                    }
                    className="group flex flex-col items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--rca-gold)] rounded-lg px-3 py-2"
                    aria-label={item.name}
                  >
                    {content}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Category cards (shown prominently when no logo images exist; compact links below when logos exist) */}
        {categoryItems.length > 0 && (
          <div className={`grid ${gridColsClass} gap-4 sm:gap-5`}>
            {categoryItems.map((item, idx) => {
              const isHighlighted = logoItems.length === 0 && idx === highlightIdx;
              const href = item.projectUrl?.trim() || '/collaborations';
              return (
                <Link
                  key={item.id}
                  href={href}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border px-6 py-5 text-center transition-all duration-300 ${
                    isHighlighted
                      ? 'border-[var(--rca-gold)] bg-[var(--rca-card)] shadow-[0_14px_34px_-12px_rgba(40,88,78,0.22)] -translate-y-0.5'
                      : 'border-[var(--rca-border)] bg-[var(--rca-card)] hover:border-[var(--rca-gold)]/80 hover:-translate-y-0.5'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-[var(--rca-gold)] transition-transform duration-500 origin-left ${
                      isHighlighted ? 'scale-x-100' : 'scale-x-0 group-hover:scale-x-100'
                    }`}
                  />

                  <div className="flex items-center justify-center gap-2 mb-2.5">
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
                    className="mx-auto mt-3.5 block h-px w-10 bg-[var(--rca-border-strong)] group-hover:w-16 group-hover:bg-[var(--rca-gold)] transition-all duration-300"
                  />
                </Link>
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Case Study / Partner Modal */}
      {selectedLogo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selectedLogo.name}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setSelectedLogo(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                {selectedLogo.category && (
                  <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                    {selectedLogo.category}
                  </p>
                )}
                <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                  {selectedLogo.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLogo(null)}
                aria-label="Close partner details"
                className="rounded-full border border-[var(--rca-border)] p-1.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isLogoImageUrl(selectedLogo.logoTextOrUrl) && (
              <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-5 flex items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={resolveMediaUrl(selectedLogo.logoTextOrUrl)}
                  alt={selectedLogo.name}
                  className="h-12 w-auto max-w-[200px] object-contain"
                />
              </div>
            )}

            {selectedLogo.description && (
              <p className="text-sm leading-relaxed text-[var(--rca-ink-secondary)]">
                {selectedLogo.description}
              </p>
            )}

            <div className="pt-2 flex flex-wrap justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setSelectedLogo(null)}
                className="rca-btn-secondary rounded-full px-5 py-2 text-xs"
              >
                Close
              </button>
              <Link
                href={selectedLogo.projectUrl?.trim() || '/collaborations'}
                target={/^https?:\/\//i.test(selectedLogo.projectUrl || '') ? '_blank' : undefined}
                rel={
                  /^https?:\/\//i.test(selectedLogo.projectUrl || '')
                    ? 'noopener noreferrer'
                    : undefined
                }
                className="rca-btn-primary rounded-full px-5 py-2 text-xs"
              >
                <span>{selectedLogo.projectUrl ? 'View Project' : 'Collaborate'}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
