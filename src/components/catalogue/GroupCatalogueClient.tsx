'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type {
  ArtworkRecord,
  CustomCategoryRecord,
  GroupRecord,
  MasterSize,
  SubtypeRecord,
  ThemeRecord,
} from '@/types/rca';
import { ArtworkCard } from './ArtworkCard';
import { GalleryImage } from '@/components/ui/GalleryImage';
import { resolveCustomCategoryImage } from '@/lib/customArtworkDefaults';

interface GroupCatalogueClientProps {
  group: GroupRecord;
  themes: ThemeRecord[];
  subtypes?: SubtypeRecord[];
  artworks: ArtworkRecord[];
  sizes: MasterSize[];
  customCategories: CustomCategoryRecord[];
  initialThemeSlug?: string;
}

export function GroupCatalogueClient({
  group,
  themes,
  subtypes = [],
  artworks,
  sizes,
  customCategories,
  initialThemeSlug,
}: GroupCatalogueClientProps) {
  const [selectedThemeSlug, setSelectedThemeSlug] = useState<string>(initialThemeSlug || 'all');
  const [selectedSubtypeKey, setSelectedSubtypeKey] = useState<string>('all');
  const [selectedSizeId, setSelectedSizeId] = useState<string>('all');
  const [expandedCatId, setExpandedCatId] = useState<string | null>(
    customCategories[0]?.id || null
  );

  const themeMap = useMemo(() => new Map(themes.map((t) => [t.id, t])), [themes]);
  const subtypeMap = useMemo(() => new Map(subtypes.map((s) => [s.id, s])), [subtypes]);

  const activeTheme =
    selectedThemeSlug !== 'all'
      ? themes.find((t) => t.slug === selectedThemeSlug)
      : undefined;

  const availableSubtypeOptions = useMemo(() => {
    const counts = new Map<string, { key: string; label: string; count: number }>();
    for (const art of artworks) {
      if (selectedThemeSlug !== 'all' && art.themeSlug !== selectedThemeSlug) continue;
      const matched = art.subtypeId ? subtypeMap.get(art.subtypeId) : undefined;
      const key = art.subtypeId || (art.subtypeName ? art.subtypeName.toLowerCase() : '');
      const label = matched?.name || art.subtypeName || '';
      if (!key || !label) continue;
      const prev = counts.get(key);
      counts.set(key, { key, label, count: (prev?.count || 0) + 1 });
    }
    return Array.from(counts.values());
  }, [artworks, selectedThemeSlug, subtypeMap]);

  const filteredArtworks = useMemo(() => {
    return artworks.filter((art) => {
      if (selectedThemeSlug !== 'all' && art.themeSlug !== selectedThemeSlug) {
        return false;
      }
      if (selectedSubtypeKey !== 'all') {
        const artKey = art.subtypeId || (art.subtypeName ? art.subtypeName.toLowerCase() : '');
        if (artKey !== selectedSubtypeKey) return false;
      }
      if (selectedSizeId !== 'all') {
        const hasSize = art.variants.some((v) => v.sizeId === selectedSizeId);
        if (!hasSize) return false;
      }
      return true;
    });
  }, [artworks, selectedThemeSlug, selectedSubtypeKey, selectedSizeId]);

  const configuredSizes = useMemo(() => {
    const usedIds = new Set<string>();
    for (const art of artworks) {
      for (const v of art.variants) {
        if (v.sizeId) usedIds.add(v.sizeId);
      }
    }
    return sizes.filter((s) => usedIds.has(s.id));
  }, [artworks, sizes]);

  const isCustomOrInstallation =
    group.defaultAction === 'consultation' ||
    group.slug === 'art-installations' ||
    group.slug === 'bespoke-art' ||
    customCategories.length > 0;

  return (
    <div className="py-12 md:py-16">
      <div className="rca-container">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-2 text-xs text-[var(--rca-ink-muted)] font-ui uppercase tracking-[0.14em]">
          <Link href="/" className="hover:text-[var(--rca-ink)]">Home</Link>
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          {activeTheme ? (
            <>
              <Link
                href={`/collections/${group.slug}`}
                onClick={() => setSelectedThemeSlug('all')}
                className="hover:text-[var(--rca-ink)]"
              >
                {group.name}
              </Link>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="text-[var(--rca-ink)]">{activeTheme.name}</span>
            </>
          ) : (
            <span className="text-[var(--rca-ink)]">{group.name}</span>
          )}
        </nav>

        {/* Header */}
        <div className="max-w-3xl mb-10 space-y-3">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            {group.defaultAction === 'consultation'
              ? 'Studio Consultation Commissions'
              : 'Curated Studio Catalogue'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">
            {activeTheme ? activeTheme.name : group.name}
          </h1>
          <p className="text-base leading-relaxed text-[var(--rca-ink-secondary)]">
            {activeTheme ? activeTheme.description : group.description}
          </p>
        </div>

        {/* Expandable Categories with Images for Commissions / Installations / Bespoke Art */}
        {isCustomOrInstallation && customCategories.length > 0 && (
          <section className="mb-14 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-ink-muted)]">
                Commission Categories
              </h2>
              <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                {customCategories.length} Disciplines
              </span>
            </div>
            <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] divide-y divide-[var(--rca-border)] overflow-hidden shadow-xs">
              {customCategories.map((cat) => {
                const isOpen = expandedCatId === cat.id;
                const { url: catImage, alt: catAlt } = resolveCustomCategoryImage(cat, artworks);
                return (
                  <div key={cat.id} className="transition-colors hover:bg-[var(--rca-canvas-warm)]/50">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setExpandedCatId(isOpen ? null : cat.id)}
                      className="w-full px-4 sm:px-6 py-4 sm:py-5 flex items-center justify-between text-left gap-4"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <div className="relative h-14 w-20 sm:h-16 sm:w-24 shrink-0 overflow-hidden rounded-xl border border-[var(--rca-border)] bg-[var(--rca-surface-muted)]">
                          <GalleryImage
                            src={catImage}
                            alt={catAlt}
                            fill
                            sizes="96px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-display text-xl sm:text-2xl text-[var(--rca-ink)] truncate">
                            {cat.title}
                          </h3>
                          {cat.subtitle && (
                            <p className="font-ui text-[10px] sm:text-xs uppercase tracking-[0.14em] text-[var(--rca-gold-text)] mt-0.5 truncate">
                              {cat.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[var(--rca-ink-secondary)] transition-transform duration-300 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div className="px-4 sm:px-6 pb-7 pt-1 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start border-t border-[var(--rca-border)]/60 bg-[var(--rca-canvas-warm)]/35">
                        <div className="lg:col-span-5 relative aspect-[4/3] rounded-xl border border-[var(--rca-border)] bg-[var(--rca-surface-muted)] overflow-hidden">
                          <GalleryImage
                            src={catImage}
                            alt={catAlt}
                            fill
                            sizes="(max-width: 1024px) 100vw, 40vw"
                            className="object-cover"
                          />
                        </div>
                        <div className="lg:col-span-7 space-y-4">
                          <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)]">
                            {cat.description}
                          </p>
                          {cat.highlights.length > 0 && (
                            <ul className="space-y-1.5 text-sm text-[var(--rca-ink)]">
                              {cat.highlights.map((h) => (
                                <li key={h} className="flex items-center gap-2">
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--rca-gold)]" />
                                  <span>{h}</span>
                                </li>
                              ))}
                            </ul>
                          )}
                          <div className="pt-2 flex flex-wrap gap-3">
                            <Link
                              href={`/order-request?type=consultation&artwork=${encodeURIComponent(cat.title)}`}
                              className="rca-btn-primary rounded-full px-6 py-3 text-xs"
                            >
                              Request Consultation
                            </Link>
                            {cat.exploreHref && (
                              <Link
                                href={cat.exploreHref}
                                className="rca-btn-secondary rounded-full px-6 py-3 text-xs"
                              >
                                Explore Works
                              </Link>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Modern Responsive Dropdown Filter Toolbar */}
        {(themes.length > 1 || availableSubtypeOptions.length > 0 || configuredSizes.length > 0) && (
          <div className="mb-10 rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 sm:p-5 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-center">
              {themes.length > 1 && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="theme-filter"
                    className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]"
                  >
                    Series / Theme
                  </label>
                  <select
                    id="theme-filter"
                    value={selectedThemeSlug}
                    onChange={(e) => {
                      setSelectedThemeSlug(e.target.value);
                      setSelectedSubtypeKey('all');
                    }}
                    className="rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3.5 py-2.5 text-xs font-medium text-[var(--rca-ink)]"
                  >
                    <option value="all">All Series &amp; Themes</option>
                    {themes.map((theme) => (
                      <option key={theme.id} value={theme.slug}>
                        {theme.name}
                        {theme.status === 'coming_soon' ? ' (Coming Soon)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {availableSubtypeOptions.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="subtype-filter"
                    className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]"
                  >
                    Subtype / Edition
                  </label>
                  <select
                    id="subtype-filter"
                    value={selectedSubtypeKey}
                    onChange={(e) => setSelectedSubtypeKey(e.target.value)}
                    className="rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3.5 py-2.5 text-xs font-medium text-[var(--rca-ink)]"
                  >
                    <option value="all">All Editions</option>
                    {availableSubtypeOptions.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label} ({opt.count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {configuredSizes.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="size-filter"
                    className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)]"
                  >
                    Size (Inches)
                  </label>
                  <select
                    id="size-filter"
                    value={selectedSizeId}
                    onChange={(e) => setSelectedSizeId(e.target.value)}
                    className="rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3.5 py-2.5 text-xs font-medium text-[var(--rca-ink)]"
                  >
                    <option value="all">All Sizes</option>
                    {configuredSizes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.dimensionsInches ? `${s.dimensionsInches}` : s.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Artworks Grid */}
        {filteredArtworks.length === 0 ? (
          <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-12 text-center space-y-3">
            <p className="font-display text-2xl text-[var(--rca-ink)]">
              No live works match this filter yet
            </p>
            <p className="text-sm text-[var(--rca-ink-secondary)]">
              Explore all themes or submit a bespoke commission request with your preferred dimensions.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedThemeSlug('all');
                setSelectedSubtypeKey('all');
                setSelectedSizeId('all');
              }}
              className="mt-2 border border-[var(--rca-ink)] px-5 py-2 font-ui text-xs uppercase tracking-[0.14em]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filteredArtworks.map((art) => (
              <ArtworkCard
                key={art.id}
                artwork={art}
                theme={themeMap.get(art.themeId)}
                group={group}
                subtype={art.subtypeId ? subtypeMap.get(art.subtypeId) : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
