'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import type { AtelierProcessStage } from '@/types/rca';
import { Reveal } from '@/components/ui/Reveal';

export function AtelierProcess({
  eyebrow,
  title,
  stages,
  brandName,
}: {
  eyebrow: string;
  title: string;
  stages: AtelierProcessStage[];
  brandName: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  if (!stages || stages.length === 0) return null;
  const current = stages[activeIdx] || stages[0];

  return (
    <section className="py-16 md:py-24 border-t border-[var(--rca-border)] bg-[var(--rca-canvas)]">
      <div className="rca-container">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)] mb-2">
                {eyebrow}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                {title}
              </h2>
            </div>
            <Link
              href="/order-request"
              className="inline-flex items-center gap-2 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)] underline decoration-[var(--rca-border-strong)] underline-offset-4 hover:decoration-[var(--rca-gold)]"
            >
              <span>Begin a Commission</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 space-y-3">
            {stages.map((stage, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={stage.step}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`w-full text-left p-5 rounded-2xl border transition-all duration-300 flex items-start gap-4 ${
                    isActive
                      ? 'border-[var(--rca-gold)] bg-[#141311] text-white shadow-lg'
                      : 'border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] text-[var(--rca-ink)] hover:border-[var(--rca-gold)]'
                  }`}
                >
                  <span
                    className={`font-display text-2xl leading-none ${
                      isActive ? 'text-[#DFC072]' : 'text-[var(--rca-gold-text)]'
                    }`}
                  >
                    {stage.step}
                  </span>
                  <div>
                    <p className="font-display text-xl leading-snug">{stage.title}</p>
                    <p
                      className={`font-ui text-[10px] uppercase tracking-[0.16em] mt-1 ${
                        isActive ? 'text-[#C9C3B8]' : 'text-[var(--rca-ink-muted)]'
                      }`}
                    >
                      {stage.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-8 sm:p-12 shadow-xs flex flex-col justify-between">
            <div className="space-y-5">
              <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-4">
                <span className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
                  Stage {current.step} · {current.subtitle}
                </span>
                <span className="text-xs text-[var(--rca-ink-muted)]">{brandName}</span>
              </div>
              <h3 className="font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
                {current.title}
              </h3>
              <p className="text-base sm:text-lg leading-relaxed text-[var(--rca-ink-secondary)]">
                {current.description}
              </p>
            </div>

            <div className="pt-8 mt-8 border-t border-[var(--rca-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-2 text-xs text-[var(--rca-ink)]">
                <CheckCircle2 className="h-4 w-4 text-[var(--rca-gold-text)] shrink-0" />
                <span>{current.meta}</span>
              </div>
              <Link
                href="/order-request"
                className="rca-btn-primary px-6 py-3 text-xs"
              >
                <span>Submit Order Request</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
