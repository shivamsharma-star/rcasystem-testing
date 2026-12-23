'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Cloud,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { DEFAULT_CUSTOM_ARTWORK_CARDS } from '@/lib/customArtworkDefaults';
import { CloudMediaPickerModal } from './CloudMediaPickerModal';
import type {
  ArtworkMediaItem,
  ArtworkRecord,
  CustomCategoryRecord,
  CustomerActionType,
  EntityStatus,
  GroupRecord,
  MasterSize,
  MediaAssetRecord,
  SubtypeRecord,
  ThemeRecord,
} from '@/types/rca';

export type CatalogueSubTab =
  | 'artworks'
  | 'groups'
  | 'themes'
  | 'subtypes'
  | 'custom_categories'
  | 'sizes';

export type CataloguePartKey =
  | 'artworks'
  | 'groups'
  | 'themes'
  | 'subtypes'
  | 'custom_categories'
  | 'sizes';

interface AdminCatalogueSectionProps {
  groups: GroupRecord[];
  themes: ThemeRecord[];
  subtypes: SubtypeRecord[];
  artworks: ArtworkRecord[];
  customCategories: CustomCategoryRecord[];
  sizes: MasterSize[];
  mediaAssets?: MediaAssetRecord[];
  loadingSubTab?: boolean;
  onSubTabChange?: (subTab: CatalogueSubTab) => void;
  onEnsureParts?: (parts: CataloguePartKey[]) => void;
  onEnsureMediaLoaded?: () => void;
  getAuthHeaders: () => Promise<Record<string, string>>;
  uploadMedia: (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels'
  ) => Promise<{ url: string; provider: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  onSaveSizes: (sizes: MasterSize[]) => Promise<void>;
  onSaveArtwork: (art: ArtworkRecord) => Promise<void>;
  onDeleteArtwork: (id: string) => Promise<void>;
  onSaveGroup: (group: GroupRecord) => Promise<void>;
  onDeleteGroup: (id: string) => Promise<void>;
  onSaveTheme: (theme: ThemeRecord) => Promise<void>;
  onDeleteTheme: (id: string) => Promise<void>;
  onSaveSubtype: (subtype: SubtypeRecord) => Promise<void>;
  onDeleteSubtype: (id: string) => Promise<void>;
  onSaveCustomCategory: (cat: CustomCategoryRecord) => Promise<void>;
  onDeleteCustomCategory: (id: string) => Promise<void>;
  useHardcodedCustomArtworks?: boolean;
  onToggleHardcodedCustomArtworks?: (enabled: boolean) => void | Promise<void>;
  useHardcodedCatalogue?: boolean;
  onToggleHardcodedCatalogue?: (enabled: boolean) => void | Promise<void>;
  onSizesChange: (sizes: MasterSize[]) => void;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onRequestConfirm?: (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: 'default' | 'danger';
    onConfirm: () => Promise<void>;
  }) => void;
}

type _UnusedCatalogueSubTab = CatalogueSubTab;

const STATUS_BADGE: Record<string, string> = {
  live: 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35',
  coming_soon: 'bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] border-[var(--rca-gold)]/45',
  draft: 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]',
  hidden: 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]',
  archived: 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]',
};

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `item-${Date.now()}`
  );
}

function sanitizeSlugInput(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 64);
}

export function AdminCatalogueSection({
  groups,
  themes,
  subtypes,
  artworks,
  customCategories,
  sizes,
  mediaAssets = [],
  loadingSubTab = false,
  onSubTabChange,
  onEnsureParts,
  onEnsureMediaLoaded,
  getAuthHeaders,
  uploadMedia,
  onDeleteMedia,
  onSaveSizes,
  onSaveArtwork,
  onDeleteArtwork,
  onSaveGroup,
  onDeleteGroup,
  onSaveTheme,
  onDeleteTheme,
  onSaveSubtype,
  onDeleteSubtype,
  onSaveCustomCategory,
  onDeleteCustomCategory,
  useHardcodedCustomArtworks = false,
  onToggleHardcodedCustomArtworks,
  useHardcodedCatalogue = false,
  onToggleHardcodedCatalogue,
  onSizesChange,
  onNotify,
  onError,
  onRequestConfirm,
}: AdminCatalogueSectionProps) {
  const askConfirm = (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: 'default' | 'danger';
    onConfirm: () => Promise<void>;
  }) => {
    if (onRequestConfirm) {
      onRequestConfirm(opts);
    } else if (typeof window === 'undefined' || window.confirm(`${opts.title}\n\n${opts.message}`)) {
      void opts.onConfirm();
    }
  };
  const [subTab, setSubTab] = useState<CatalogueSubTab>('artworks');
  const [artworkQuery, setArtworkQuery] = useState('');
  const [editingArtwork, setEditingArtwork] = useState<ArtworkRecord | null>(null);
  const [editingGroup, setEditingGroup] = useState<GroupRecord | null>(null);
  const [editingTheme, setEditingTheme] = useState<ThemeRecord | null>(null);
  const [editingSubtype, setEditingSubtype] = useState<SubtypeRecord | null>(null);
  const [quickSubtypeOpen, setQuickSubtypeOpen] = useState(false);
  const [quickSubtypeName, setQuickSubtypeName] = useState('');
  const [editingCustomCat, setEditingCustomCat] = useState<CustomCategoryRecord | null>(null);
  const [highlightsText, setHighlightsText] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cloudPickerTarget, setCloudPickerTarget] = useState<
    'artwork' | 'group' | 'theme' | 'subtype' | 'custom_cat' | null
  >(null);

  useEffect(() => {
    if (cloudPickerTarget !== null) {
      onEnsureMediaLoaded?.();
    }
  }, [cloudPickerTarget, onEnsureMediaLoaded]);

  useEffect(() => {
    if (editingTheme) {
      onEnsureParts?.(['groups']);
    }
  }, [editingTheme, onEnsureParts]);

  useEffect(() => {
    if (editingSubtype) {
      onEnsureParts?.(['groups', 'themes']);
    }
  }, [editingSubtype, onEnsureParts]);

  useEffect(() => {
    if (editingCustomCat) {
      onEnsureParts?.(['groups']);
    }
  }, [editingCustomCat, onEnsureParts]);

  // AI disabled in admin catalogue (commented out per request)
  // const [aiOpen, setAiOpen] = useState(false);
  // const [aiPrompt, setAiPrompt] = useState('');
  // const [aiBusy, setAiBusy] = useState(false);
  void getAuthHeaders;

  const filteredArtworks = useMemo(() => {
    const q = artworkQuery.trim().toLowerCase();
    if (!q) return artworks;
    return artworks.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.themeSlug.toLowerCase().includes(q) ||
        (a.subtypeName || '').toLowerCase().includes(q) ||
        (a.variationLabel || '').toLowerCase().includes(q) ||
        a.placements.join(' ').toLowerCase().includes(q)
    );
  }, [artworks, artworkQuery]);

  /* Admin Catalogue AI temporarily disabled
  const handleGenerateCatalogueAi = async (e: React.FormEvent) => { ... };
  */

  return (
    <div className="space-y-6">
      {/* Catalogue Data Source Toggle (Default = Firebase/Firestore) */}
      {onToggleHardcodedCatalogue && (
        <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                {useHardcodedCatalogue
                  ? 'Hardcoded Mode ON · Built-in Seed Data'
                  : 'Firebase Mode Active (Default)'}
              </span>
              <p className="font-display text-xl text-[var(--rca-ink)]">
                Catalogue Data Source (Artworks, Types, Series, Subtypes &amp; Commissions)
              </p>
            </div>
            <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
              {useHardcodedCatalogue
                ? 'Hardcoded Mode is ON: Public website shows built-in default catalogue data (0 extra DB reads). All your saved Firebase records below remain preserved.'
                : 'Firebase Mode is ON (default): Public website displays your live saved Artworks, Catalogue Types, Series, Subtypes, Sizes, and Commission Categories directly from Firebase/Firestore.'}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={useHardcodedCatalogue}
              onClick={() => onToggleHardcodedCatalogue(!useHardcodedCatalogue)}
              className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                useHardcodedCatalogue
                  ? 'border-emerald-600 bg-emerald-600'
                  : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  useHardcodedCatalogue ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
            <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
              {useHardcodedCatalogue ? 'Hardcoded' : 'Firebase'}
            </span>
          </div>
        </div>
      )}

      {/* Sub-navigation for Full Runtime Catalogue Management */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--rca-border)] pb-3">
        {(
          [
            ['artworks', `Artworks (${artworks.length})`],
            ['groups', `Catalogue Types (${groups.length})`],
            ['themes', `Series / Themes (${themes.length})`],
            ['subtypes', `Subtypes / Editions (${subtypes.length})`],
            ['custom_categories', `Custom Artworks & Commissions (${customCategories.length})`],
            ['sizes', `Master Sizes (${sizes.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSubTab(id);
              onSubTabChange?.(id);
            }}
            className={`border px-3.5 py-2 font-ui text-[11px] uppercase tracking-[0.12em] transition-colors ${
              subTab === id
                ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loadingSubTab && (
        <div className="flex items-center gap-2 border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-4 py-2.5 text-xs text-[var(--rca-ink-secondary)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--rca-gold-text)]" />
          <span>Loading {subTab.replace('_', ' ')} from database...</span>
        </div>
      )}

      {/* 1. ARTWORKS */}
      {subTab === 'artworks' && (
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">
              Artworks ({filteredArtworks.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={artworkQuery}
                onChange={(e) => setArtworkQuery(e.target.value)}
                placeholder="Filter artworks by title, theme, or type..."
                className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs w-full sm:w-56"
              />
              {/* Catalogue AI button commented out per request
              <button
                type="button"
                onClick={() => setAiOpen((v) => !v)}
                className="rca-btn-secondary px-3.5 py-2 text-[11px]"
              >
                <Wand2 className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                <span>Catalogue AI</span>
              </button>
              */}
              <button
                type="button"
                onClick={() => {
                  onEnsureParts?.(['groups', 'themes', 'subtypes', 'sizes']);
                  const ts = Date.now();
                  const defaultTheme = themes[0];
                  setEditingArtwork({
                    id: `art_${ts}`,
                    slug: `new-piece-${String(ts).slice(-4)}`,
                    name: 'New Artwork',
                    primaryGroupId: defaultTheme?.groupId || groups[0]?.id || 'artworks',
                    placements: [defaultTheme?.groupSlug || groups[0]?.slug || 'artworks'],
                    themeId: defaultTheme?.id || 'lotus-pond',
                    themeSlug: defaultTheme?.slug || 'lotus-pond',
                    subtypeId: subtypes[0]?.id || '',
                    subtypeName: subtypes[0]?.name || 'Original Edition',
                    variationLabel: subtypes[0]?.name || 'Original Edition',
                    shortDescription: 'Handcrafted resin and mixed-media artwork.',
                    essay: 'Handcrafted to order by Richa Chandrawanshi Arts.',
                    materialFinish: 'Archival layered resin and mineral pigments',
                    media: [{ url: '/images/gallery-lotus.svg', alt: 'New Artwork', kind: 'primary' }],
                    showPrice: true,
                    defaultAction: 'enquiry',
                    bestseller: false,
                    featuredOrder: artworks.length + 1,
                    relatedArtworkIds: [],
                    status: 'live',
                    launch: {
                      launchAt: null,
                      countdown: false,
                      teaserMedia: ['/images/gallery-texture.svg'],
                      teaserCopy: '',
                      ribbon: 'New',
                      homeFeature: false,
                      notifyOptIn: false,
                      autoPublish: false,
                    },
                    variants: [
                      {
                        id: `art_${ts}-v1`,
                        artworkId: `art_${ts}`,
                        name: 'Signature Edition',
                        sizeInches: '24 x 36 in',
                        priceInr: 28000,
                        availability: 'made_to_order',
                        leadTimeWeeks: '8-10 weeks',
                        order: 1,
                      },
                    ],
                  });
                }}
                className="rca-btn-primary px-3.5 py-2 text-[11px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Artwork</span>
              </button>
            </div>
          </div>

          {/* Catalogue AI Generator panel commented out per request */}

          <div className="divide-y divide-[var(--rca-border)]">
            {filteredArtworks.map((art) => (
              <div
                key={art.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-display text-lg text-[var(--rca-ink)]">{art.name}</p>
                    <span
                      className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                        STATUS_BADGE[art.status] || STATUS_BADGE.draft
                      }`}
                    >
                      {art.status}
                    </span>
                  </div>
                  <p className="text-[var(--rca-ink-muted)]">
                    Types: {art.placements.join(', ')} · Theme: {art.themeSlug}
                    {(art.subtypeName || art.variationLabel) &&
                      ` · Subtype: ${art.subtypeName || art.variationLabel}`}{' '}
                    · Media: {art.media.length} · Variants: {art.variants.length}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onEnsureParts?.(['groups', 'themes', 'subtypes', 'sizes']);
                      setQuickSubtypeOpen(false);
                      setQuickSubtypeName('');
                      setEditingArtwork(structuredClone(art));
                    }}
                    className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui uppercase text-[10px] tracking-[0.12em] hover:border-[var(--rca-ink)]"
                  >
                    <ImageIcon className="h-3 w-3 inline mr-1" />
                    Edit Full Details
                  </button>
                  <select
                    value={art.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as EntityStatus;
                      if (nextStatus === art.status) return;
                      askConfirm({
                        title: `Update Artwork Status?`,
                        message: `Change status of "${art.name}" from "${art.status}" to "${nextStatus}"?`,
                        confirmLabel: 'Confirm & Save',
                        onConfirm: async () => {
                          try {
                            await onSaveArtwork({ ...art, status: nextStatus });
                            onNotify(`Status updated for ${art.name}`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Unable to update status');
                          }
                        },
                      });
                    }}
                    className="border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  >
                    {['draft', 'coming_soon', 'live', 'hidden', 'archived'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Artwork "${art.name}"?`,
                        message: `This will permanently delete "${art.name}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeleteArtwork(art.id);
                            onNotify(`Deleted artwork "${art.name}".`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Unable to delete artwork');
                          }
                        },
                      })
                    }
                    aria-label={`Delete ${art.name}`}
                    className="border border-red-200 p-1.5 text-[var(--rca-danger)] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. CATALOGUE TYPES / GROUPS (Artworks, Lighting, Functional Art, Mirrors, Installations, Bespoke Art) */}
      {subTab === 'groups' && (
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Catalogue Types ({groups.length})
              </h2>
              <p className="text-xs text-[var(--rca-ink-secondary)]">
                Manage top-level catalogue types shown in Header Navigation, Homepage Strip, and Collection pages (e.g., Artworks, Lighting, Installations, Bespoke Art).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const ts = Date.now();
                setEditingGroup({
                  id: `grp_${ts}`,
                  slug: `new-type-${String(ts).slice(-4)}`,
                  name: 'New Catalogue Type',
                  navGroup: 'collections',
                  description: 'Curated collection description.',
                  heroImage: '/images/gallery-lotus.svg',
                  order: groups.length + 1,
                  defaultAction: 'enquiry',
                  status: 'live',
                });
              }}
              className="rca-btn-primary px-4 py-2 text-xs shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Type</span>
            </button>
          </div>

          <div className="rounded-xl border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)]/30 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-[var(--rca-ink-secondary)]">
              Looking for <strong>Artistic Flooring</strong>, <strong>Custom Paintings</strong>, <strong>Custom Objects / Sculptural</strong>, <strong>Bespoke Furniture</strong>, or <strong>Site-Specific Installations</strong>? They are managed under Commission Categories.
            </span>
            <button
              type="button"
              onClick={() => {
                setSubTab('custom_categories');
                onSubTabChange?.('custom_categories');
              }}
              className="font-ui text-[10px] uppercase tracking-[0.12em] underline text-[var(--rca-gold-text)] shrink-0"
            >
              Open Custom Artworks &amp; Commissions →
            </button>
          </div>

          <div className="divide-y divide-[var(--rca-border)]">
            {groups.map((grp) => (
              <div
                key={grp.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {grp.heroImage && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(grp.heroImage)}
                      alt={grp.name}
                      className="h-14 w-20 object-cover border border-[var(--rca-border)] shrink-0 bg-[var(--rca-canvas-warm)]"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display text-xl text-[var(--rca-ink)]">{grp.name}</span>
                      <span
                        className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                          STATUS_BADGE[grp.status] || STATUS_BADGE.draft
                        }`}
                      >
                        {grp.status}
                      </span>
                      <span className="text-[10px] font-ui uppercase text-[var(--rca-gold-text)] border border-[var(--rca-border)] px-2 py-0.5">
                        {grp.defaultAction}
                      </span>
                    </div>
                    <p className="text-[var(--rca-ink-muted)]">/collections/{grp.slug} · Order #{grp.order}</p>
                    <p className="text-[var(--rca-ink-secondary)] max-w-2xl">{grp.description}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingGroup(structuredClone(grp))}
                    className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    Edit Type
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Catalogue Type "${grp.name}"?`,
                        message: `This will permanently delete "${grp.name}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeleteGroup(grp.id);
                            onNotify(`Deleted catalogue type "${grp.name}".`);
                          } catch (err: unknown) {
                            onError(
                              err instanceof Error ? err.message : 'Unable to delete catalogue type'
                            );
                          }
                        },
                      })
                    }
                    className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                    aria-label={`Delete ${grp.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3B. SUBTYPES / EDITIONS (Signature, Intricate, Padma Vana, Custom Subtypes) */}
      {subTab === 'subtypes' && (
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Catalogue Subtypes &amp; Editions ({subtypes.length})
              </h2>
              <p className="text-xs text-[var(--rca-ink-secondary)]">
                Create runtime subtypes like Signature, Intricate, Padma Vana, Classic Moon, etc. Stored in Firestore and selectable while creating artworks or filtering collections.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const ts = Date.now();
                setEditingSubtype({
                  id: `sub_${ts}`,
                  slug: `new-subtype-${String(ts).slice(-4)}`,
                  name: 'New Subtype',
                  groupSlug: groups[0]?.slug || '',
                  themeId: '',
                  description: '',
                  order: subtypes.length + 1,
                  status: 'live',
                });
              }}
              className="rca-btn-primary px-4 py-2 text-xs shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Subtype</span>
            </button>
          </div>

          <div className="rounded-xl border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)]/30 px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
            <span className="text-[var(--rca-ink-secondary)]">
              Looking for <strong>Artistic Flooring</strong> or other Commission Categories? They are managed in <strong>Custom Artworks &amp; Commissions</strong>, not Subtypes.
            </span>
            <button
              type="button"
              onClick={() => {
                setSubTab('custom_categories');
                onSubTabChange?.('custom_categories');
              }}
              className="font-ui text-[10px] uppercase tracking-[0.12em] underline text-[var(--rca-gold-text)] shrink-0"
            >
              Open Custom Artworks &amp; Commissions →
            </button>
          </div>

          <div className="divide-y divide-[var(--rca-border)]">
            {subtypes.map((sub) => {
              const parentGroup = groups.find((g) => g.slug === sub.groupSlug);
              const parentTheme = themes.find((t) => t.id === sub.themeId);
              return (
                <div
                  key={sub.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xl text-[var(--rca-ink)]">{sub.name}</span>
                      <span
                        className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                          STATUS_BADGE[sub.status] || STATUS_BADGE.draft
                        }`}
                      >
                        {sub.status}
                      </span>
                      {parentGroup && (
                        <span className="border border-[var(--rca-border)] px-2 py-0.5 text-[10px] font-ui uppercase text-[var(--rca-gold-text)]">
                          Type: {parentGroup.name}
                        </span>
                      )}
                      {parentTheme && (
                        <span className="border border-[var(--rca-border)] px-2 py-0.5 text-[10px] font-ui uppercase text-[var(--rca-ink-secondary)]">
                          Series: {parentTheme.name}
                        </span>
                      )}
                    </div>
                    {sub.description && (
                      <p className="text-[var(--rca-ink-secondary)] max-w-2xl">{sub.description}</p>
                    )}
                    <p className="text-[var(--rca-ink-muted)]">
                      Slug: {sub.slug} · Order #{sub.order}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingSubtype(structuredClone(sub))}
                      className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                    >
                      Edit Subtype
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        askConfirm({
                          title: `Delete Subtype "${sub.name}"?`,
                          message: `This will permanently delete "${sub.name}". Are you sure?`,
                          confirmLabel: 'Yes, Delete',
                          tone: 'danger',
                          onConfirm: async () => {
                            try {
                              await onDeleteSubtype(sub.id);
                              onNotify(`Deleted subtype "${sub.name}".`);
                            } catch (err: unknown) {
                              onError(
                                err instanceof Error ? err.message : 'Unable to delete subtype'
                              );
                            }
                          },
                        })
                      }
                      className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                      aria-label={`Delete ${sub.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3. SERIES / THEMES */}
      {subTab === 'themes' && (
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Collection Series &amp; Themes ({themes.length})
              </h2>
              <p className="text-xs text-[var(--rca-ink-secondary)]">
                Create or edit themes like Lotus Pond, Ocean, Whale, Moon Lamps, etc.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const ts = Date.now();
                const defGrp = groups[0];
                setEditingTheme({
                  id: `theme_${ts}`,
                  groupId: defGrp?.id || 'artworks',
                  groupSlug: defGrp?.slug || 'artworks',
                  slug: `new-series-${String(ts).slice(-4)}`,
                  name: 'New Series',
                  subtitle: 'Collection Series',
                  description: 'Describe this artwork series.',
                  coverImage: '/images/gallery-lotus.svg',
                  order: themes.length + 1,
                  status: 'live',
                  launch: {
                    launchAt: null,
                    countdown: false,
                    teaserMedia: ['/images/gallery-texture.svg'],
                    teaserCopy: '',
                    ribbon: 'New',
                    homeFeature: false,
                    notifyOptIn: false,
                    autoPublish: false,
                  },
                });
              }}
              className="rca-btn-primary px-4 py-2 text-xs shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Series / Theme</span>
            </button>
          </div>

          <div className="divide-y divide-[var(--rca-border)]">
            {themes.map((th) => (
              <div
                key={th.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display text-xl text-[var(--rca-ink)]">{th.name}</span>
                    <span
                      className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                        STATUS_BADGE[th.status] || STATUS_BADGE.draft
                      }`}
                    >
                      {th.status}
                    </span>
                  </div>
                  <p className="text-[var(--rca-ink-muted)]">
                    Type: {th.groupSlug} · /collections/{th.groupSlug}/{th.slug}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setEditingTheme(structuredClone(th))}
                    className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    Edit Series
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Series "${th.name}"?`,
                        message: `This will permanently delete "${th.name}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeleteTheme(th.id);
                            onNotify(`Deleted series "${th.name}".`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Unable to delete series');
                          }
                        },
                      })
                    }
                    className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                    aria-label={`Delete ${th.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. CUSTOM ARTWORKS, INSTALLATIONS & BESPOKE ART CATEGORIES */}
      {subTab === 'custom_categories' && (
        <div className="space-y-4">
          {onToggleHardcodedCustomArtworks && (
            <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                    {useHardcodedCustomArtworks
                      ? 'Hardcoded Mode ON · Built-in 6 Cards'
                      : 'Firebase Mode Active (Default)'}
                  </span>
                  <p className="font-display text-xl text-[var(--rca-ink)]">
                    /custom-artworks Commission Disciplines Source
                  </p>
                </div>
                <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                  {useHardcodedCustomArtworks
                    ? 'Hardcoded Mode is ON: /custom-artworks displays the built-in 6 default cards (Custom Wall Art, Functional Art, Installations, Floral Preservation, Memory Preservation, Bespoke Projects). Your saved Firebase records below remain preserved.'
                    : 'Firebase Mode is ON (default): /custom-artworks displays your live saved categories from Firebase/Firestore below.'}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={useHardcodedCustomArtworks}
                  onClick={() => onToggleHardcodedCustomArtworks(!useHardcodedCustomArtworks)}
                  className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                    useHardcodedCustomArtworks
                      ? 'border-emerald-600 bg-emerald-600'
                      : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      useHardcodedCustomArtworks ? 'translate-x-7' : 'translate-x-1'
                    }`}
                  />
                </button>
                <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                  {useHardcodedCustomArtworks ? 'Hardcoded' : 'Firebase'}
                </span>
              </div>
            </div>
          )}

        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Custom Artworks &amp; Commission Categories ({customCategories.length})
              </h2>
              <p className="text-xs text-[var(--rca-ink-secondary)]">
                Edit or add commission cards shown on /custom-artworks, Installations, and Bespoke Art pages (Custom Wall Art, Functional Art, Installations, Floral Preservation, Memory Preservation, Bespoke Projects, etc.).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: 'Import 6 Default Custom Artworks Cards?',
                    message:
                      'This will save the 6 default /custom-artworks discipline cards (Custom Wall Art, Functional Art, Installations, Floral Preservation, Memory Preservation, Bespoke Projects) into Firebase so you can edit their text, order, links, and images.',
                    confirmLabel: 'Confirm & Import',
                    onConfirm: async () => {
                      setSaving(true);
                      try {
                        for (const card of DEFAULT_CUSTOM_ARTWORK_CARDS) {
                          await onSaveCustomCategory(card);
                        }
                        onNotify('Imported 6 default Custom Artworks cards into Firebase.');
                      } catch (err: unknown) {
                        onError(
                          err instanceof Error ? err.message : 'Unable to import default cards'
                        );
                      } finally {
                        setSaving(false);
                      }
                    },
                  })
                }
                className="border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3.5 py-2 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
              >
                Load 6 Default Cards
              </button>
              <button
                type="button"
                onClick={() => {
                  const ts = Date.now();
                  const blank: CustomCategoryRecord = {
                    id: `cat_${ts}`,
                    groupSlug: 'bespoke-art',
                    slug: `commission-category-${String(ts).slice(-4)}`,
                    title: 'New Commission Category',
                    subtitle: 'Bespoke Consultation',
                    description: 'Describe this installation or bespoke category.',
                    highlights: ['Custom dimensions in inches', 'On-site consultation'],
                    gallery: [{ url: '/images/gallery-installation.svg', alt: 'Category preview', kind: 'primary' }],
                    exploreHref: '',
                    showOnCustomPage: true,
                    order: customCategories.length + 1,
                    status: 'live',
                  };
                  setHighlightsText(blank.highlights.join('\n'));
                  setEditingCustomCat(blank);
                }}
                className="rca-btn-primary px-4 py-2 text-xs shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Category</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--rca-border)]">
            {customCategories.map((cat) => (
              <div
                key={cat.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-start gap-3 min-w-0">
                  {cat.gallery?.[0]?.url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(cat.gallery[0].url)}
                      alt={cat.title}
                      className="h-14 w-20 object-cover border border-[var(--rca-border)] shrink-0 bg-[var(--rca-canvas-warm)]"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-xl text-[var(--rca-ink)]">{cat.title}</span>
                      <span
                        className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                          STATUS_BADGE[cat.status] || STATUS_BADGE.draft
                        }`}
                      >
                        {cat.status}
                      </span>
                      <span className="text-[10px] font-ui uppercase text-[var(--rca-gold-text)] border border-[var(--rca-border)] px-2 py-0.5">
                        #{cat.order} · {cat.groupSlug}
                      </span>
                      {(!cat.gallery?.[0]?.url ||
                        /^\/images\/gallery-[^/]+\.svg(\?|$)/i.test(cat.gallery[0].url)) && (
                        <span className="text-[10px] font-ui uppercase text-amber-700 border border-amber-500/40 bg-amber-500/10 px-2 py-0.5">
                          Placeholder Image — Upload Real Photo
                        </span>
                      )}
                    </div>
                    <p className="text-[var(--rca-ink-secondary)] max-w-2xl">
                      {cat.subtitle ? `${cat.subtitle} — ` : ''}
                      {cat.description}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setHighlightsText((cat.highlights || []).join('\n'));
                      setEditingCustomCat(structuredClone(cat));
                    }}
                    className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    Edit Category
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Category "${cat.title}"?`,
                        message: `This will permanently delete "${cat.title}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeleteCustomCategory(cat.id);
                            onNotify(`Deleted "${cat.title}".`);
                          } catch (err: unknown) {
                            onError(
                              err instanceof Error ? err.message : 'Unable to delete category'
                            );
                          }
                        },
                      })
                    }
                    className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                    aria-label={`Delete ${cat.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      )}

      {/* 5. MASTER SIZES */}
      {subTab === 'sizes' && (
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Master Sizes (8 Slots · Inches Only)
              </h2>
              <p className="text-xs text-[var(--rca-ink-secondary)]">
                Configure standard inch dimensions (e.g., &ldquo;24 x 36 in&rdquo;).
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (saving) return;
                setSaving(true);
                try {
                  await onSaveSizes(sizes);
                  onNotify('Saved 8 master sizes.');
                } catch (err: unknown) {
                  onError(err instanceof Error ? err.message : 'Unable to save sizes');
                } finally {
                  setSaving(false);
                }
              }}
              className="rca-btn-primary px-5 py-2 text-xs disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Sizes'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {sizes.map((s, idx) => (
              <div key={s.id} className="border border-[var(--rca-border)] p-3 space-y-2 text-xs">
                <p className="font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                  Slot {s.slotIndex}
                </p>
                <input
                  value={s.dimensionsInches || ''}
                  placeholder="e.g. 24 x 36 in"
                  onChange={(e) => {
                    const val = e.target.value || null;
                    const next = [...sizes];
                    next[idx] = {
                      ...s,
                      dimensionsInches: val,
                      label: val || `Size ${s.slotIndex} (Inches TBD)`,
                    };
                    onSizesChange(next);
                  }}
                  className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ARTWORK EDITOR DRAWER */}
      {editingArtwork && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="bg-[var(--rca-card)] w-full max-w-2xl h-full overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-4">
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                Edit {editingArtwork.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingArtwork(null)}
                aria-label="Close artwork editor"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Artwork Title *
                  </label>
                  <input
                    value={editingArtwork.name}
                    onChange={(e) => setEditingArtwork({ ...editingArtwork, name: e.target.value })}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Slug *</label>
                  <input
                    value={editingArtwork.slug}
                    onChange={(e) =>
                      setEditingArtwork({ ...editingArtwork, slug: sanitizeSlugInput(e.target.value) })
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Primary Catalogue Type
                  </label>
                  <select
                    value={editingArtwork.primaryGroupId}
                    onChange={(e) => {
                      const grp = groups.find((g) => g.id === e.target.value);
                      const nextPlacements = Array.from(
                        new Set([grp?.slug || e.target.value, ...editingArtwork.placements])
                      );
                      setEditingArtwork({
                        ...editingArtwork,
                        primaryGroupId: e.target.value,
                        placements: nextPlacements,
                      });
                    }}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Series / Theme
                  </label>
                  <select
                    value={editingArtwork.themeId}
                    onChange={(e) => {
                      const th = themes.find((t) => t.id === e.target.value);
                      setEditingArtwork({
                        ...editingArtwork,
                        themeId: e.target.value,
                        themeSlug: th?.slug || editingArtwork.themeSlug,
                      });
                    }}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    {themes.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.groupSlug})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-ui uppercase tracking-[0.12em]">
                      Subtype / Edition
                    </label>
                    <button
                      type="button"
                      onClick={() => setQuickSubtypeOpen((v) => !v)}
                      className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)] hover:underline"
                    >
                      {quickSubtypeOpen ? 'Close' : '+ New Subtype'}
                    </button>
                  </div>
                  <select
                    value={editingArtwork.subtypeId || ''}
                    onChange={(e) => {
                      const sub = subtypes.find((s) => s.id === e.target.value);
                      setEditingArtwork({
                        ...editingArtwork,
                        subtypeId: sub?.id || '',
                        subtypeName: sub?.name || '',
                        variationLabel:
                          sub?.name &&
                          (!editingArtwork.variationLabel ||
                            editingArtwork.variationLabel === editingArtwork.subtypeName ||
                            editingArtwork.variationLabel === 'Original Edition')
                            ? sub.name
                            : editingArtwork.variationLabel,
                      });
                    }}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    <option value="">-- Select Subtype (Signature / Intricate / Custom) --</option>
                    {subtypes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                        {s.themeId ? ` (${themes.find((t) => t.id === s.themeId)?.name || s.themeId})` : ''}
                      </option>
                    ))}
                  </select>
                  {quickSubtypeOpen && (
                    <div className="mt-2 flex gap-1.5">
                      <input
                        value={quickSubtypeName}
                        onChange={(e) => setQuickSubtypeName(e.target.value)}
                        placeholder="e.g. Signature, Intricate, Limited"
                        className="flex-1 min-w-0 border border-[var(--rca-border-strong)] px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const trimmed = quickSubtypeName.trim();
                          if (!trimmed) return;
                          const grp = groups.find((g) => g.id === editingArtwork.primaryGroupId);
                          const newSub: SubtypeRecord = {
                            id: slugify(trimmed),
                            slug: slugify(trimmed),
                            name: trimmed,
                            groupSlug: grp?.slug || '',
                            themeId: editingArtwork.themeId || '',
                            description: `${trimmed} subtype`,
                            order: subtypes.length + 1,
                            status: 'live',
                          };
                          try {
                            await onSaveSubtype(newSub);
                            setEditingArtwork({
                              ...editingArtwork,
                              subtypeId: newSub.id,
                              subtypeName: newSub.name,
                              variationLabel: newSub.name,
                            });
                            setQuickSubtypeName('');
                            setQuickSubtypeOpen(false);
                            onNotify(`Subtype "${newSub.name}" saved to Firestore.`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Unable to save subtype');
                          }
                        }}
                        className="rca-btn-primary px-3 py-1.5 text-[10px]"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Edition Display Label
                  </label>
                  <input
                    value={editingArtwork.variationLabel || ''}
                    onChange={(e) =>
                      setEditingArtwork({ ...editingArtwork, variationLabel: e.target.value })
                    }
                    placeholder="e.g. Signature (7 Sizes)"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Action Type
                  </label>
                  <select
                    value={editingArtwork.defaultAction}
                    onChange={(e) =>
                      setEditingArtwork({
                        ...editingArtwork,
                        defaultAction: e.target.value as CustomerActionType,
                      })
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    <option value="enquiry">Enquiry / Order Request</option>
                    <option value="consultation">Bespoke Consultation</option>
                  </select>
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Status</label>
                  <select
                    value={editingArtwork.status}
                    onChange={(e) =>
                      setEditingArtwork({ ...editingArtwork, status: e.target.value as EntityStatus })
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    <option value="live">live</option>
                    <option value="draft">draft</option>
                    <option value="coming_soon">coming_soon</option>
                    <option value="hidden">hidden</option>
                    <option value="archived">archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1.5">
                  Show in Catalogue Types
                </label>
                <div className="flex flex-wrap gap-2">
                  {groups.map((g) => {
                    const checked = editingArtwork.placements.includes(g.slug);
                    return (
                      <label
                        key={g.id}
                        className="inline-flex items-center gap-1.5 border border-[var(--rca-border)] px-2.5 py-1 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? Array.from(new Set([...editingArtwork.placements, g.slug]))
                              : editingArtwork.placements.filter((p) => p !== g.slug);
                            setEditingArtwork({
                              ...editingArtwork,
                              placements: next.length > 0 ? next : [g.slug],
                            });
                          }}
                        />
                        <span>{g.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                  Short Description
                </label>
                <input
                  value={editingArtwork.shortDescription}
                  onChange={(e) =>
                    setEditingArtwork({ ...editingArtwork, shortDescription: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                  Material &amp; Finish
                </label>
                <input
                  value={editingArtwork.materialFinish}
                  onChange={(e) =>
                    setEditingArtwork({ ...editingArtwork, materialFinish: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>

              <div className="space-y-3 border-t border-[var(--rca-border)] pt-4">
                {uploadingMedia && (
                  <div className="flex items-center gap-2 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-xs text-[var(--rca-ink)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--rca-gold-text)]" />
                    <span>Uploading media to Cloud... Please wait.</span>
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                      Artwork Gallery &amp; Media ({editingArtwork.media.length})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCloudPickerTarget('artwork')}
                      className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>Select from Cloud</span>
                    </button>
                    <label className="rca-btn-primary px-3 py-1.5 text-[10px] cursor-pointer">
                      {uploadingMedia ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>{uploadingMedia ? 'Uploading to Cloud...' : 'Upload Photos / Videos'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,video/mp4,video/webm"
                        className="sr-only"
                        disabled={uploadingMedia}
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (files.length === 0) return;
                          setUploadingMedia(true);
                          try {
                            const uploadedItems: ArtworkMediaItem[] = [];
                            for (const file of files) {
                              const res = await uploadMedia(file, 'catalogue');
                              const isVideo = file.type.startsWith('video/');
                              uploadedItems.push({
                                url: res.url,
                                alt: editingArtwork.name,
                                kind: isVideo
                                  ? 'video'
                                  : editingArtwork.media.length === 0 && uploadedItems.length === 0
                                    ? 'primary'
                                    : 'closeup',
                              });
                            }
                            setEditingArtwork((prev) =>
                              prev ? { ...prev, media: [...prev.media, ...uploadedItems] } : prev
                            );
                            onNotify(`${uploadedItems.length} media file(s) added.`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Upload failed');
                          } finally {
                            setUploadingMedia(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingArtwork({
                          ...editingArtwork,
                          media: [
                            ...editingArtwork.media,
                            {
                              url: '',
                              alt: editingArtwork.name,
                              kind: editingArtwork.media.length === 0 ? 'primary' : 'closeup',
                            },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Link</span>
                    </button>
                  </div>
                </div>

                {editingArtwork.media.map((m, idx) => (
                  <div
                    key={`art-media-${idx}`}
                    className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-3 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)]">
                        Item #{idx + 1} {idx === 0 ? '· Cover' : ''}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={m.kind}
                          onChange={(e) => {
                            const nextMedia = [...editingArtwork.media];
                            nextMedia[idx] = {
                              ...m,
                              kind: e.target.value as ArtworkMediaItem['kind'],
                            };
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2 py-1 text-[11px]"
                        >
                          <option value="primary">Primary View</option>
                          <option value="closeup">Close-Up Detail</option>
                          <option value="mockup">Room Mockup</option>
                          <option value="video">Video</option>
                        </select>
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const nextMedia = [...editingArtwork.media];
                            [nextMedia[idx - 1], nextMedia[idx]] = [nextMedia[idx], nextMedia[idx - 1]];
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1 disabled:opacity-35"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === editingArtwork.media.length - 1}
                          onClick={() => {
                            const nextMedia = [...editingArtwork.media];
                            [nextMedia[idx], nextMedia[idx + 1]] = [nextMedia[idx + 1], nextMedia[idx]];
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1 disabled:opacity-35"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const nextMedia = editingArtwork.media.filter((_, i) => i !== idx);
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="border border-red-200 bg-[var(--rca-card)] p-1 text-[var(--rca-danger)]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-3 items-start">
                      <div className="h-16 w-20 shrink-0 border border-[var(--rca-border)] bg-[var(--rca-card)] overflow-hidden flex items-center justify-center">
                        {m.url ? (
                          m.kind === 'video' || /\.(mp4|webm)(\?|$)/i.test(m.url) ? (
                            <video src={m.url} className="h-full w-full object-cover" muted />
                          ) : (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={m.url} alt={m.alt || editingArtwork.name} className="h-full w-full object-cover" />
                          )
                        ) : (
                          <ImageIcon className="h-5 w-5 text-[var(--rca-ink-muted)]" />
                        )}
                      </div>
                      <div className="flex-1 space-y-2 min-w-0">
                        <input
                          value={m.url}
                          placeholder="Paste image/video link..."
                          onChange={(e) => {
                            const nextMedia = [...editingArtwork.media];
                            nextMedia[idx] = { ...m, url: e.target.value };
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
                        />
                        <input
                          value={m.alt}
                          placeholder="Caption / description..."
                          onChange={(e) => {
                            const nextMedia = [...editingArtwork.media];
                            nextMedia[idx] = { ...m, alt: e.target.value };
                            setEditingArtwork({ ...editingArtwork, media: nextMedia });
                          }}
                          className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-[11px]"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                  Artwork Story / Details
                </label>
                <textarea
                  rows={3}
                  value={editingArtwork.essay}
                  onChange={(e) => setEditingArtwork({ ...editingArtwork, essay: e.target.value })}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>

              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingArtwork.showPrice}
                    onChange={(e) =>
                      setEditingArtwork({ ...editingArtwork, showPrice: e.target.checked })
                    }
                  />
                  <span>Show INR price publicly</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={editingArtwork.bestseller}
                    onChange={(e) =>
                      setEditingArtwork({ ...editingArtwork, bestseller: e.target.checked })
                    }
                  />
                  <span>Bestseller</span>
                </label>
              </div>

              {/* Variants Editor with Add & Delete */}
              <div className="space-y-2 border-t border-[var(--rca-border)] pt-4">
                <div className="flex items-center justify-between">
                  <p className="font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                    Sizes &amp; Variants (Inches &amp; INR)
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingArtwork({
                        ...editingArtwork,
                        variants: [
                          ...editingArtwork.variants,
                          {
                            id: `${editingArtwork.id}-v${Date.now()}`,
                            artworkId: editingArtwork.id,
                            name: `Size ${editingArtwork.variants.length + 1}`,
                            sizeInches: '24 x 36 in',
                            priceInr: null,
                            availability: 'made_to_order',
                            leadTimeWeeks: '8-10 weeks',
                            order: editingArtwork.variants.length + 1,
                          },
                        ],
                      })
                    }
                    className="border border-[var(--rca-border-strong)] px-2.5 py-1 font-ui text-[10px] uppercase"
                  >
                    + Add Size Variant
                  </button>
                </div>
                {editingArtwork.variants.map((v, idx) => (
                  <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={v.name}
                      placeholder="Label"
                      onChange={(e) => {
                        const next = [...editingArtwork.variants];
                        next[idx] = { ...v, name: e.target.value };
                        setEditingArtwork({ ...editingArtwork, variants: next });
                      }}
                      className="col-span-4 border border-[var(--rca-border-strong)] px-2 py-1.5"
                    />
                    <input
                      placeholder="e.g. 24 x 36 in"
                      value={v.sizeInches || ''}
                      onChange={(e) => {
                        const next = [...editingArtwork.variants];
                        next[idx] = { ...v, sizeInches: e.target.value || null };
                        setEditingArtwork({ ...editingArtwork, variants: next });
                      }}
                      className="col-span-4 border border-[var(--rca-border-strong)] px-2 py-1.5"
                    />
                    <input
                      type="number"
                      placeholder="INR"
                      value={v.priceInr ?? ''}
                      onChange={(e) => {
                        const next = [...editingArtwork.variants];
                        next[idx] = {
                          ...v,
                          priceInr: e.target.value ? Number(e.target.value) : null,
                        };
                        setEditingArtwork({ ...editingArtwork, variants: next });
                      }}
                      className="col-span-3 border border-[var(--rca-border-strong)] px-2 py-1.5"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setEditingArtwork({
                          ...editingArtwork,
                          variants: editingArtwork.variants.filter((_, i) => i !== idx),
                        })
                      }
                      className="col-span-1 text-[var(--rca-danger)] flex justify-center"
                      aria-label="Remove variant"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--rca-border)] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingArtwork(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingArtwork || saving) return;
                  if (!editingArtwork.name.trim()) {
                    onError('Artwork title is required.');
                    return;
                  }
                  setSaving(true);
                  try {
                    const normalized: ArtworkRecord = {
                      ...editingArtwork,
                      name: editingArtwork.name.trim(),
                      slug: slugify(editingArtwork.slug || editingArtwork.name),
                      media: editingArtwork.media.filter((m) => m.url.trim()),
                    };
                    await onSaveArtwork(normalized);
                    setEditingArtwork(null);
                    onNotify(`Saved artwork "${normalized.name}".`);
                  } catch (err: unknown) {
                    onError(err instanceof Error ? err.message : 'Unable to save artwork');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rca-btn-primary px-6 py-2 text-xs disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GROUP (CATALOGUE TYPE) EDITOR MODAL */}
      {editingGroup && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                Edit Catalogue Type · {editingGroup.name}
              </h3>
              <button type="button" onClick={() => setEditingGroup(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-ui uppercase mb-1">Name *</label>
                <input
                  value={editingGroup.name}
                  onChange={(e) => setEditingGroup({ ...editingGroup, name: e.target.value })}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Slug *</label>
                <input
                  value={editingGroup.slug}
                  onChange={(e) =>
                    setEditingGroup({ ...editingGroup, slug: sanitizeSlugInput(e.target.value) })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Customer Action</label>
                <select
                  value={editingGroup.defaultAction}
                  onChange={(e) =>
                    setEditingGroup({
                      ...editingGroup,
                      defaultAction: e.target.value as CustomerActionType,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="enquiry">Catalogue Enquiry</option>
                  <option value="consultation">Bespoke Consultation</option>
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Status</label>
                <select
                  value={editingGroup.status}
                  onChange={(e) =>
                    setEditingGroup({ ...editingGroup, status: e.target.value as EntityStatus })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="live">live</option>
                  <option value="coming_soon">coming_soon</option>
                  <option value="draft">draft</option>
                  <option value="hidden">hidden</option>
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Order</label>
                <input
                  type="number"
                  value={editingGroup.order}
                  onChange={(e) =>
                    setEditingGroup({ ...editingGroup, order: Number(e.target.value) || 1 })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block font-ui uppercase mb-1">Hero Image (URL / Cloud / Upload)</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={editingGroup.heroImage}
                    placeholder="Paste image URL, select from Cloud, or upload"
                    onChange={(e) => setEditingGroup({ ...editingGroup, heroImage: e.target.value })}
                    className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setCloudPickerTarget('group')}
                    title="Select hero image from Cloud"
                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud</span>
                  </button>
                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 text-[10px] font-ui uppercase cursor-pointer shrink-0">
                    {uploadingMedia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingMedia}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadingMedia(true);
                        try {
                          const res = await uploadMedia(f, 'catalogue');
                          setEditingGroup({ ...editingGroup, heroImage: res.url });
                          onNotify('Type hero image uploaded to Cloud.');
                        } catch (err: unknown) {
                          onError(err instanceof Error ? err.message : 'Upload failed');
                        } finally {
                          setUploadingMedia(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {editingGroup.heroImage && (
                  <div className="h-20 w-32 overflow-hidden border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveMediaUrl(editingGroup.heroImage)}
                      alt={editingGroup.name || 'Type hero preview'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block font-ui uppercase mb-1">Description</label>
              <textarea
                rows={3}
                value={editingGroup.description}
                onChange={(e) => setEditingGroup({ ...editingGroup, description: e.target.value })}
                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingGroup || saving) return;
                  if (!editingGroup.name.trim()) {
                    onError('Catalogue type name is required.');
                    return;
                  }
                  setSaving(true);
                  try {
                    const normalized: GroupRecord = {
                      ...editingGroup,
                      name: editingGroup.name.trim(),
                      slug: slugify(editingGroup.slug || editingGroup.name),
                    };
                    await onSaveGroup(normalized);
                    setEditingGroup(null);
                    onNotify(`Saved catalogue type "${normalized.name}".`);
                  } catch (err: unknown) {
                    onError(err instanceof Error ? err.message : 'Unable to save catalogue type');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Type'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* THEME / SERIES EDITOR MODAL */}
      {editingTheme && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                Edit Series · {editingTheme.name}
              </h3>
              <button type="button" onClick={() => setEditingTheme(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-ui uppercase mb-1">Name *</label>
                <input
                  value={editingTheme.name}
                  onChange={(e) => setEditingTheme({ ...editingTheme, name: e.target.value })}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Slug *</label>
                <input
                  value={editingTheme.slug}
                  onChange={(e) =>
                    setEditingTheme({ ...editingTheme, slug: sanitizeSlugInput(e.target.value) })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Parent Catalogue Type</label>
                <select
                  value={editingTheme.groupId}
                  onChange={(e) => {
                    const grp = groups.find((g) => g.id === e.target.value);
                    setEditingTheme({
                      ...editingTheme,
                      groupId: e.target.value,
                      groupSlug: grp?.slug || editingTheme.groupSlug,
                    });
                  }}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Status</label>
                <select
                  value={editingTheme.status}
                  onChange={(e) =>
                    setEditingTheme({ ...editingTheme, status: e.target.value as EntityStatus })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="live">live</option>
                  <option value="coming_soon">coming_soon</option>
                  <option value="draft">draft</option>
                  <option value="hidden">hidden</option>
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Subtitle</label>
                <input
                  value={editingTheme.subtitle || ''}
                  onChange={(e) => setEditingTheme({ ...editingTheme, subtitle: e.target.value })}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block font-ui uppercase mb-1">Cover Image (URL / Cloud / Upload)</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={editingTheme.coverImage}
                    placeholder="Paste image URL, select from Cloud, or upload"
                    onChange={(e) => setEditingTheme({ ...editingTheme, coverImage: e.target.value })}
                    className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setCloudPickerTarget('theme')}
                    title="Select cover from Cloud"
                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud</span>
                  </button>
                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 text-[10px] font-ui uppercase cursor-pointer shrink-0">
                    {uploadingMedia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingMedia}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadingMedia(true);
                        try {
                          const res = await uploadMedia(f, 'catalogue');
                          setEditingTheme({ ...editingTheme, coverImage: res.url });
                          onNotify('Theme cover uploaded to Cloud.');
                        } catch (err: unknown) {
                          onError(err instanceof Error ? err.message : 'Upload failed');
                        } finally {
                          setUploadingMedia(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {editingTheme.coverImage && (
                  <div className="h-20 w-32 overflow-hidden border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveMediaUrl(editingTheme.coverImage)}
                      alt={editingTheme.name || 'Series cover preview'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block font-ui uppercase mb-1">Description</label>
              <textarea
                rows={3}
                value={editingTheme.description}
                onChange={(e) => setEditingTheme({ ...editingTheme, description: e.target.value })}
                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTheme(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingTheme || saving) return;
                  if (!editingTheme.name.trim()) {
                    onError('Series name is required.');
                    return;
                  }
                  setSaving(true);
                  try {
                    const normalized: ThemeRecord = {
                      ...editingTheme,
                      name: editingTheme.name.trim(),
                      slug: slugify(editingTheme.slug || editingTheme.name),
                    };
                    await onSaveTheme(normalized);
                    setEditingTheme(null);
                    onNotify(`Saved series "${normalized.name}".`);
                  } catch (err: unknown) {
                    onError(err instanceof Error ? err.message : 'Unable to save series');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Series'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBTYPE EDITOR MODAL */}
      {editingSubtype && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                Edit Subtype · {editingSubtype.name}
              </h3>
              <button type="button" onClick={() => setEditingSubtype(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-ui uppercase mb-1">Subtype Name *</label>
                <input
                  value={editingSubtype.name}
                  onChange={(e) =>
                    setEditingSubtype({
                      ...editingSubtype,
                      name: e.target.value,
                    })
                  }
                  placeholder="e.g. Signature or Intricate"
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Slug *</label>
                <input
                  value={editingSubtype.slug}
                  onChange={(e) =>
                    setEditingSubtype({ ...editingSubtype, slug: sanitizeSlugInput(e.target.value) })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Catalogue Type (Optional)</label>
                <select
                  value={editingSubtype.groupSlug || ''}
                  onChange={(e) =>
                    setEditingSubtype({ ...editingSubtype, groupSlug: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="">All Catalogue Types</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.slug}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Series / Theme (Optional)</label>
                <select
                  value={editingSubtype.themeId || ''}
                  onChange={(e) =>
                    setEditingSubtype({ ...editingSubtype, themeId: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="">All Themes</option>
                  {themes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Status</label>
                <select
                  value={editingSubtype.status}
                  onChange={(e) =>
                    setEditingSubtype({
                      ...editingSubtype,
                      status: e.target.value as EntityStatus,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="live">live</option>
                  <option value="coming_soon">coming_soon</option>
                  <option value="draft">draft</option>
                  <option value="hidden">hidden</option>
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Display Order</label>
                <input
                  type="number"
                  min={1}
                  value={editingSubtype.order}
                  onChange={(e) =>
                    setEditingSubtype({
                      ...editingSubtype,
                      order: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block font-ui uppercase mb-1">
                  Subtype Image (Optional · URL / Cloud / Upload)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={editingSubtype.imageUrl || ''}
                    placeholder="Paste image URL, select from Cloud, or upload"
                    onChange={(e) =>
                      setEditingSubtype({
                        ...editingSubtype,
                        imageUrl: e.target.value || undefined,
                      })
                    }
                    className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setCloudPickerTarget('subtype')}
                    title="Select subtype image from Cloud"
                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud</span>
                  </button>
                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 text-[10px] font-ui uppercase cursor-pointer shrink-0">
                    {uploadingMedia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingMedia}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadingMedia(true);
                        try {
                          const res = await uploadMedia(f, 'catalogue');
                          setEditingSubtype({ ...editingSubtype, imageUrl: res.url });
                          onNotify('Subtype image uploaded to Cloud.');
                        } catch (err: unknown) {
                          onError(err instanceof Error ? err.message : 'Upload failed');
                        } finally {
                          setUploadingMedia(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {editingSubtype.imageUrl && (
                  <div className="h-20 w-32 overflow-hidden border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveMediaUrl(editingSubtype.imageUrl)}
                      alt={editingSubtype.name || 'Subtype preview'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block font-ui uppercase mb-1">Description</label>
              <textarea
                rows={2}
                value={editingSubtype.description || ''}
                onChange={(e) =>
                  setEditingSubtype({ ...editingSubtype, description: e.target.value })
                }
                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingSubtype(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingSubtype || saving) return;
                  if (!editingSubtype.name.trim()) {
                    onError('Subtype name is required.');
                    return;
                  }
                  setSaving(true);
                  try {
                    const normalized: SubtypeRecord = {
                      ...editingSubtype,
                      name: editingSubtype.name.trim(),
                      slug: slugify(editingSubtype.slug || editingSubtype.name),
                    };
                    await onSaveSubtype(normalized);
                    setEditingSubtype(null);
                    onNotify(`Saved subtype "${normalized.name}".`);
                  } catch (err: unknown) {
                    onError(err instanceof Error ? err.message : 'Unable to save subtype');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Subtype'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM CATEGORY (INSTALLATIONS / BESPOKE ART) EDITOR MODAL */}
      {editingCustomCat && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto text-xs">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                Edit Commission Category · {editingCustomCat.title}
              </h3>
              <button type="button" onClick={() => setEditingCustomCat(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-ui uppercase mb-1">Title *</label>
                <input
                  value={editingCustomCat.title}
                  onChange={(e) => setEditingCustomCat({ ...editingCustomCat, title: e.target.value })}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Parent Group</label>
                <select
                  value={editingCustomCat.groupSlug}
                  onChange={(e) =>
                    setEditingCustomCat({ ...editingCustomCat, groupSlug: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.slug}>
                      {g.name} ({g.slug})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Subtitle</label>
                <input
                  value={editingCustomCat.subtitle || ''}
                  onChange={(e) =>
                    setEditingCustomCat({ ...editingCustomCat, subtitle: e.target.value })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Status</label>
                <select
                  value={editingCustomCat.status}
                  onChange={(e) =>
                    setEditingCustomCat({
                      ...editingCustomCat,
                      status: e.target.value as EntityStatus,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="live">live</option>
                  <option value="draft">draft</option>
                  <option value="coming_soon">coming_soon</option>
                  <option value="hidden">hidden</option>
                </select>
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">Display Order</label>
                <input
                  type="number"
                  min={1}
                  value={editingCustomCat.order}
                  onChange={(e) =>
                    setEditingCustomCat({
                      ...editingCustomCat,
                      order: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-ui uppercase mb-1">
                  Explore Works Link (Optional)
                </label>
                <input
                  value={editingCustomCat.exploreHref || ''}
                  placeholder="/collections/functional-art"
                  onChange={(e) =>
                    setEditingCustomCat({
                      ...editingCustomCat,
                      exploreHref: e.target.value,
                    })
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="cat-show-custom-page"
                  type="checkbox"
                  checked={editingCustomCat.showOnCustomPage !== false}
                  onChange={(e) =>
                    setEditingCustomCat({
                      ...editingCustomCat,
                      showOnCustomPage: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-[var(--rca-gold)]"
                />
                <label htmlFor="cat-show-custom-page" className="cursor-pointer select-none">
                  Show on /custom-artworks page
                </label>
              </div>
              <div className="sm:col-span-2 space-y-2">
                <label className="block font-ui uppercase mb-1">Preview Image (URL / Cloud / Upload)</label>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={editingCustomCat.gallery[0]?.url || ''}
                    placeholder="Paste image URL, select from Cloud, or upload"
                    onChange={(e) =>
                      setEditingCustomCat({
                        ...editingCustomCat,
                        gallery: [
                          {
                            url: e.target.value,
                            alt: editingCustomCat.title,
                            kind: 'primary',
                          },
                        ],
                      })
                    }
                    className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={() => setCloudPickerTarget('custom_cat')}
                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud</span>
                  </button>
                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 text-[10px] font-ui uppercase cursor-pointer shrink-0">
                    {uploadingMedia ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingMedia ? 'Uploading...' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingMedia}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadingMedia(true);
                        try {
                          const res = await uploadMedia(f, 'catalogue');
                          setEditingCustomCat({
                            ...editingCustomCat,
                            gallery: [{ url: res.url, alt: editingCustomCat.title, kind: 'primary' }],
                          });
                          onNotify('Image uploaded to Cloud.');
                        } catch (err: unknown) {
                          onError(err instanceof Error ? err.message : 'Upload failed');
                        } finally {
                          setUploadingMedia(false);
                        }
                      }}
                    />
                  </label>
                </div>
                {editingCustomCat.gallery[0]?.url && (
                  <div className="h-20 w-32 overflow-hidden border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={resolveMediaUrl(editingCustomCat.gallery[0].url)}
                      alt={editingCustomCat.title || 'Category preview'}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}
              </div>
            </div>
            <div>
              <label className="block font-ui uppercase mb-1">Description</label>
              <textarea
                rows={3}
                value={editingCustomCat.description}
                onChange={(e) =>
                  setEditingCustomCat({ ...editingCustomCat, description: e.target.value })
                }
                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-ui uppercase mb-1">
                Highlights (one per line)
              </label>
              <textarea
                rows={3}
                value={highlightsText}
                onChange={(e) => setHighlightsText(e.target.value)}
                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCustomCat(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingCustomCat || saving) return;
                  if (!editingCustomCat.title.trim()) {
                    onError('Category title is required.');
                    return;
                  }
                  setSaving(true);
                  try {
                    const nextCat: CustomCategoryRecord = {
                      ...editingCustomCat,
                      title: editingCustomCat.title.trim(),
                      slug: slugify(editingCustomCat.slug || editingCustomCat.title),
                      highlights: highlightsText
                        .split(/\r?\n/)
                        .map((s) => s.trim())
                        .filter(Boolean),
                    };
                    await onSaveCustomCategory(nextCat);
                    setEditingCustomCat(null);
                    onNotify(`Saved "${nextCat.title}".`);
                  } catch (err: unknown) {
                    onError(err instanceof Error ? err.message : 'Unable to save category');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Category'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CloudMediaPickerModal
        open={cloudPickerTarget !== null}
        onClose={() => setCloudPickerTarget(null)}
        mediaAssets={mediaAssets}
        accept={cloudPickerTarget === 'artwork' ? 'all' : 'image'}
        uploadFolder="catalogue"
        onUploadMedia={uploadMedia}
        onDeleteMedia={onDeleteMedia}
        onSelect={(asset) => {
          if (cloudPickerTarget === 'artwork' && editingArtwork) {
            const isVideo = asset.kind === 'video';
            setEditingArtwork({
              ...editingArtwork,
              media: [
                ...editingArtwork.media,
                {
                  url: asset.url,
                  alt: editingArtwork.name || asset.name,
                  kind: isVideo ? 'video' : editingArtwork.media.length === 0 ? 'primary' : 'closeup',
                },
              ],
            });
            onNotify(`Attached "${asset.name}" from Cloud.`);
          } else if (cloudPickerTarget === 'group' && editingGroup) {
            setEditingGroup({ ...editingGroup, heroImage: asset.url });
            onNotify(`Selected "${asset.name}" from Cloud.`);
          } else if (cloudPickerTarget === 'theme' && editingTheme) {
            setEditingTheme({ ...editingTheme, coverImage: asset.url });
            onNotify(`Selected "${asset.name}" from Cloud.`);
          } else if (cloudPickerTarget === 'subtype' && editingSubtype) {
            setEditingSubtype({ ...editingSubtype, imageUrl: asset.url });
            onNotify(`Selected "${asset.name}" from Cloud.`);
          } else if (cloudPickerTarget === 'custom_cat' && editingCustomCat) {
            setEditingCustomCat({
              ...editingCustomCat,
              gallery: [{ url: asset.url, alt: editingCustomCat.title, kind: 'primary' }],
            });
            onNotify(`Selected "${asset.name}" from Cloud.`);
          }
        }}
      />
    </div>
  );
}
