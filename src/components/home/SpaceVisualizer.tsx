'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Moon, Sparkles, Sun } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import type { VisualizerMediumItem, VisualizerMoodItem } from '@/types/rca';

type LightingMoodId = 'daylight' | 'warm' | 'evening';

const MOOD_STYLES: Record<
  LightingMoodId,
  {
    wallBg: string;
    panelBg: string;
    textColor: string;
    subColor: string;
    glow: string;
  }
> = {
  daylight: {
    wallBg: 'bg-[#F5F2EC]',
    panelBg: 'bg-white',
    textColor: 'text-[#111111]',
    subColor: 'text-[#5A5750]',
    glow: 'shadow-[0_24px_60px_rgba(17,17,17,0.12)]',
  },
  warm: {
    wallBg: 'bg-[#EDE3D2]',
    panelBg: 'bg-[#FAF5EB]',
    textColor: 'text-[#1F1A14]',
    subColor: 'text-[#5E5242]',
    glow: 'shadow-[0_24px_70px_rgba(184,150,62,0.28)]',
  },
  evening: {
    wallBg: 'bg-[#141413]',
    panelBg: 'bg-[#1D1C19]',
    textColor: 'text-white',
    subColor: 'text-[#C7C2B8]',
    glow: 'shadow-[0_24px_80px_rgba(223,192,114,0.22)]',
  },
};

const DEFAULT_MOODS: VisualizerMoodItem[] = [
  {
    id: 'daylight',
    label: 'North Daylight',
    note: 'Crisp natural daylight reveals submerged botanical depth and translucent resin layering.',
  },
  {
    id: 'warm',
    label: 'Warm 2700K Spot',
    note: 'Warm gallery spotlights awaken restrained gold accents and soft relief shadows.',
  },
  {
    id: 'evening',
    label: 'Evening Ambient',
    note: 'After dusk, backlit luminaires and metallic veins bring calm sculptural presence.',
  },
];

const DEFAULT_ITEMS: VisualizerMediumItem[] = [
  {
    id: 'lotus',
    label: 'Lotus Pond',
    title: 'Lotus Pond — Signature',
    imageUrl: '/api/media/drive/1SRxEsdDAbSTymjWeYLoaNvfT2n2EtWym',
    href: '/artworks/lotus-pond-signature',
    ctaLabel: 'Explore This Series',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    title: 'Ocean — Serenity Shore',
    imageUrl: '/api/media/drive/17PThfTiFyZf8a600wTmXCA7DzTLbahGc',
    href: '/artworks/ocean-serenity-shore',
    ctaLabel: 'Explore This Series',
  },
  {
    id: 'lighting',
    label: 'Lighting',
    title: 'Moon & Portal Luminaires',
    imageUrl: '/api/media/drive/11mRtgB0XHFbXWLFbKZseapxrBs4GQUxW',
    href: '/collections/artistic-lighting',
    ctaLabel: 'Explore This Series',
  },
];

export function SpaceVisualizer({
  eyebrow = 'Interactive Spatial Preview',
  title = 'Experience Light Across Your Space',
  moods,
  items,
}: {
  eyebrow?: string;
  title?: string;
  moods?: VisualizerMoodItem[];
  items?: VisualizerMediumItem[];
}) {
  const activeMoods = moods && moods.length > 0 ? moods : DEFAULT_MOODS;
  const activeItems = items && items.length > 0 ? items : DEFAULT_ITEMS;

  const [moodId, setMoodId] = useState<LightingMoodId>(activeMoods[1]?.id || activeMoods[0]?.id || 'warm');
  const [selectedItemId, setSelectedItemId] = useState<string>(activeItems[0]?.id || 'lotus');

  const currentMood = activeMoods.find((m) => m.id === moodId) || activeMoods[0];
  const moodStyle = MOOD_STYLES[currentMood.id] || MOOD_STYLES.warm;
  const currentItem = activeItems.find((it) => it.id === selectedItemId) || activeItems[0];

  const moodIcon = (id: LightingMoodId) => {
    if (id === 'daylight') return <Sun className="h-3.5 w-3.5" />;
    if (id === 'evening') return <Moon className="h-3.5 w-3.5" />;
    return <Sparkles className="h-3.5 w-3.5" />;
  };

  return (
    <section className="py-16 md:py-24 border-t border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
      <div className="rca-container">
        <Reveal>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div className="max-w-xl">
              <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)] mb-2">
                {eyebrow}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl text-[var(--rca-ink)]">
                {title}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeMoods.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMoodId(m.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-ui text-xs uppercase tracking-[0.14em] border transition-all ${
                    currentMood.id === m.id
                      ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium shadow-xs'
                      : 'border-[var(--rca-border-strong)] bg-[var(--rca-card)] text-[var(--rca-ink)] hover:border-[var(--rca-gold)]'
                  }`}
                >
                  {moodIcon(m.id)}
                  <span>{m.label}</span>
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div
          className={`rounded-3xl border border-[var(--rca-border)] p-6 sm:p-10 shadow-sm transition-colors duration-500 ${moodStyle.wallBg}`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <div
                className={`relative mx-auto max-w-md aspect-[4/5] rounded-2xl p-3 border border-[var(--rca-gold)]/45 transition-all duration-500 ${moodStyle.panelBg} ${moodStyle.glow}`}
              >
                <div className="relative h-full w-full overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={resolveMediaUrl(currentItem.imageUrl) || '/images/gallery-room-lotus.svg'}
                    alt={currentItem.title}
                    className={`h-full w-full object-cover transition-all duration-500 ${
                      currentMood.id === 'warm'
                        ? 'sepia-[.12] saturate-110'
                        : currentMood.id === 'evening'
                        ? 'brightness-90 contrast-110'
                        : ''
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-2">
                <p className="font-ui text-[11px] uppercase tracking-[0.2em] text-[var(--rca-gold)]">
                  {currentMood.label}
                </p>
                <h3 className={`font-display text-3xl sm:text-4xl ${moodStyle.textColor}`}>
                  {currentItem.title}
                </h3>
                <p className={`text-sm sm:text-base leading-relaxed ${moodStyle.subColor}`}>
                  {currentMood.note}
                </p>
              </div>

              <div className="space-y-2">
                <p className={`font-ui text-[11px] uppercase tracking-[0.16em] ${moodStyle.subColor}`}>
                  Preview Medium
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedItemId(item.id)}
                      className={`rounded-full px-4 py-1.5 font-ui text-xs uppercase tracking-[0.14em] border transition-colors ${
                        currentItem.id === item.id
                          ? 'border-[#DFC072] bg-[#DFC072] text-[#111111] font-medium'
                          : 'border-[#C9C3B8] bg-[#FAF8F4]/95 text-[#111111] hover:border-[#B8963E]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2">
                <Link
                  href={currentItem.href || '/collections/artworks'}
                  className="inline-flex items-center rounded-full border border-[var(--rca-gold)] bg-[#111111] px-6 py-3 font-ui text-xs uppercase tracking-[0.16em] text-[#DFC072] hover:bg-[#DFC072] hover:text-[#111111] transition-colors"
                >
                  {currentItem.ctaLabel || 'Explore This Series'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
