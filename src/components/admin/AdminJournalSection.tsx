'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Cloud,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { CloudMediaPickerModal } from './CloudMediaPickerModal';
import type {
  EntityStatus,
  JournalMediaItem,
  JournalPostRecord,
  MediaAssetRecord,
  SiteSettingsHome,
} from '@/types/rca';

export type JournalSubTab = 'posts' | 'copy';

interface AdminJournalSectionProps {
  posts: JournalPostRecord[];
  mediaAssets?: MediaAssetRecord[];
  siteSettings: SiteSettingsHome;
  useHardcodedJournalCopy: boolean;
  onToggleHardcodedJournalCopy: (enabled: boolean) => void | Promise<void>;
  onUpdateSiteSettings: (next: SiteSettingsHome) => void;
  onSaveJournalCopy: (next: SiteSettingsHome) => Promise<void>;
  onSubTabChange?: (subTab: JournalSubTab) => void;
  onEnsureMediaLoaded?: () => void;
  loadingCopySettings?: boolean;
  savingCopySettings?: boolean;
  getAuthHeaders: () => Promise<Record<string, string>>;
  uploadMedia: (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels'
  ) => Promise<{ url: string; provider: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  onSavePost: (post: JournalPostRecord) => Promise<void>;
  onDeletePost: (id: string) => Promise<void>;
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

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `journal-${Date.now()}`
  );
}

function sanitizeSlugInput(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .slice(0, 64);
}

function isVideoUrl(url: string, kind?: string): boolean {
  return kind === 'video' || /^data:video\//i.test(url) || /\.(mp4|webm|mov)(\?|$)/i.test(url);
}

export function AdminJournalSection({
  posts,
  mediaAssets = [],
  siteSettings,
  useHardcodedJournalCopy,
  onToggleHardcodedJournalCopy,
  onUpdateSiteSettings,
  onSaveJournalCopy,
  onSubTabChange,
  onEnsureMediaLoaded,
  loadingCopySettings = false,
  savingCopySettings = false,
  getAuthHeaders,
  uploadMedia,
  onDeleteMedia,
  onSavePost,
  onDeletePost,
  onNotify,
  onError,
  onRequestConfirm,
}: AdminJournalSectionProps) {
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
  const [subTab, setSubTab] = useState<JournalSubTab>('posts');
  const [editing, setEditing] = useState<JournalPostRecord | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);

  useEffect(() => {
    if (cloudPickerOpen) {
      onEnsureMediaLoaded?.();
    }
  }, [cloudPickerOpen, onEnsureMediaLoaded]);

  // AI Journal Writer commented out per request
  // const [aiOpen, setAiOpen] = useState(false);
  // const [aiTopic, setAiTopic] = useState('');
  // const [aiCategory, setAiCategory] = useState('Material & Care');
  // const [aiBusy, setAiBusy] = useState(false);
  void getAuthHeaders;

  const openBlankEditor = () => {
    const ts = Date.now();
    setEditing({
      id: `j_${ts}`,
      slug: `journal-essay-${String(ts).slice(-4)}`,
      title: '',
      excerpt: '',
      body: '',
      coverImage: '/images/gallery-lotus.svg',
      coverAlt: 'Journal essay cover',
      media: [],
      category: 'Material & Care',
      publishedAt: new Date().toISOString().slice(0, 10),
      author: 'Richa Chandrawanshi',
      status: 'live',
      seo: { title: '', description: '' },
    });
  };

  const openExistingEditor = (post: JournalPostRecord) => {
    const existingMedia: JournalMediaItem[] =
      post.media && post.media.length > 0
        ? structuredClone(post.media)
        : post.coverImage
        ? [{ url: post.coverImage, alt: post.coverAlt || post.title, kind: 'image' }]
        : [];
    setEditing({
      ...structuredClone(post),
      media: existingMedia,
    });
  };

  /* Journal AI Writer disabled
  const handleGenerateWithAi = async (e: React.FormEvent) => { ... };
  */

  const handleSave = async () => {
    if (!editing || saving) return;
    if (!editing.title.trim()) {
      onError('Journal title is required.');
      return;
    }
    setSaving(true);
    try {
      const mediaList = (editing.media || []).filter((m) => m.url.trim());
      const firstImage = mediaList.find((m) => m.kind === 'image');
      const primaryMedia = firstImage || mediaList[0];
      const finalPost: JournalPostRecord = {
        ...editing,
        title: editing.title.trim(),
        slug: slugify(editing.slug || editing.title),
        coverImage: primaryMedia?.url || editing.coverImage || '/images/gallery-lotus.svg',
        coverAlt: primaryMedia?.alt || editing.coverAlt || editing.title,
        media: mediaList,
        seo: {
          title: editing.seo?.title || editing.title,
          description: editing.seo?.description || editing.excerpt,
        },
      };
      await onSavePost(finalPost);
      setEditing(null);
      onNotify(`Saved journal "${finalPost.title}".`);
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Unable to save journal post.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-tabs: Journal Posts (Firestore) vs Surrounding Headings & Copy (Hardcoded / Firebase) */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--rca-border)] pb-3">
        {(
          [
            ['posts', `Journal Articles (${posts.length}) · Firestore`],
            ['copy', 'Surrounding Headings & Copy (Hardcoded / Firebase)'],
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

      {subTab === 'copy' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                  {useHardcodedJournalCopy ? 'Hardcoded Copy ON · 0 DB Reads' : 'Firebase Copy Active'}
                </span>
                <p className="font-display text-xl text-[var(--rca-ink)]">
                  Journal Surrounding Headings &amp; Page Copy
                </p>
              </div>
              <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                {useHardcodedJournalCopy
                  ? 'Hardcoded Mode is ON for surrounding Journal headings, eyebrows, and subtitles. Journal Articles themselves STILL load from Firestore. Your saved Firestore copy below is preserved.'
                  : 'Firebase Mode is ON: Surrounding Journal headings, page copy, and featured IDs come from Firestore. Toggling ON/OFF never deletes your saved Firestore data.'}
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                role="switch"
                aria-checked={useHardcodedJournalCopy}
                onClick={() => onToggleHardcodedJournalCopy(!useHardcodedJournalCopy)}
                className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                  useHardcodedJournalCopy
                    ? 'border-emerald-600 bg-emerald-600'
                    : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    useHardcodedJournalCopy ? 'translate-x-7' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                {useHardcodedJournalCopy ? 'Hardcoded' : 'Firebase'}
              </span>
            </div>
          </div>

          {loadingCopySettings ? (
            <div className="flex items-center gap-2 border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 text-xs text-[var(--rca-ink-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--rca-gold-text)]" />
              <span>Loading saved Firestore Journal copy...</span>
            </div>
          ) : (
            <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5 text-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                <div>
                  <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                    Firestore Journal Copy Form (Preserved across toggles)
                  </p>
                  <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                    Homepage &amp; /journal Surrounding Text
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={savingCopySettings}
                  onClick={() => onSaveJournalCopy(siteSettings)}
                  className="rca-btn-primary px-6 py-2.5 text-xs disabled:opacity-60"
                >
                  {savingCopySettings ? 'Saving...' : 'Save Journal Copy to Firestore'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Homepage Section Eyebrow
                  </label>
                  <input
                    value={siteSettings.journalEyebrow || ''}
                    onChange={(e) =>
                      onUpdateSiteSettings({ ...siteSettings, journalEyebrow: e.target.value })
                    }
                    placeholder="03 · Studio Journal"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Homepage Section Heading
                  </label>
                  <input
                    value={siteSettings.journalTitle || ''}
                    onChange={(e) =>
                      onUpdateSiteSettings({ ...siteSettings, journalTitle: e.target.value })
                    }
                    placeholder="From the Journal →"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    /journal Page Eyebrow
                  </label>
                  <input
                    value={siteSettings.journalPageEyebrow ?? 'Studio Journal'}
                    onChange={(e) =>
                      onUpdateSiteSettings({ ...siteSettings, journalPageEyebrow: e.target.value })
                    }
                    placeholder="Studio Journal"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    /journal Page Heading
                  </label>
                  <input
                    value={siteSettings.journalPageTitle ?? 'Essays, Process & Care'}
                    onChange={(e) =>
                      onUpdateSiteSettings({ ...siteSettings, journalPageTitle: e.target.value })
                    }
                    placeholder="Essays, Process & Care"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    /journal Page Subtitle
                  </label>
                  <textarea
                    rows={2}
                    value={
                      siteSettings.journalPageSubtitle ??
                      'Reflections on material craft, natural light, and commissioning contemporary art for living spaces.'
                    }
                    onChange={(e) =>
                      onUpdateSiteSettings({ ...siteSettings, journalPageSubtitle: e.target.value })
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Homepage Featured Journal IDs (comma-separated, optional)
                  </label>
                  <input
                    value={(siteSettings.journalPreviewIds || []).join(', ')}
                    onChange={(e) =>
                      onUpdateSiteSettings({
                        ...siteSettings,
                        journalPreviewIds: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="j-living-with-resin, j-commissioning-bespoke, j-lotus-pond-story"
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'posts' && (
        <>
      {/* Header & Actions */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
            Editorial &amp; Stories
          </p>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
            Journals ({posts.length})
          </h2>
          <p className="text-xs text-[var(--rca-ink-secondary)] mt-1">
            Create, edit, or delete journal articles. Each journal supports multiple photos and videos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Write Journal with AI commented out per request
          <button
            type="button"
            onClick={() => setAiOpen((v) => !v)}
            className="rca-btn-secondary px-4 py-2.5 text-xs"
          >
            <Wand2 className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
            <span>Write Journal with AI</span>
          </button>
          */}
          <button
            type="button"
            onClick={openBlankEditor}
            className="rca-btn-primary px-4 py-2.5 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Journal</span>
          </button>
        </div>
      </div>

      {/* Dedicated Journal AI Writer Panel commented out per request */}

      {/* Journals List */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] divide-y divide-[var(--rca-border)]">
        {posts.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--rca-ink-muted)]">
            No journals published yet. Click &ldquo;New Journal&rdquo; or &ldquo;Write Journal with AI&rdquo; to create one.
          </div>
        ) : (
          posts.map((post) => {
            const mediaCount = post.media?.length || (post.coverImage ? 1 : 0);
            return (
              <div
                key={post.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="h-16 w-24 shrink-0 border border-[var(--rca-border)] bg-[var(--rca-surface-muted)] overflow-hidden flex items-center justify-center">
                    {post.coverImage ? (
                      isVideoUrl(post.coverImage) ? (
                        <video src={post.coverImage} className="h-full w-full object-cover" muted />
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={post.coverImage} alt={post.title} className="h-full w-full object-cover" />
                      )
                    ) : (
                      <BookOpen className="h-5 w-5 text-[var(--rca-ink-muted)]" />
                    )}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="font-display text-xl text-[var(--rca-ink)] truncate">{post.title}</p>
                    <p className="text-[var(--rca-ink-muted)]">
                      {post.category} · {post.publishedAt} · {mediaCount} photo/video item(s) · By {post.author}
                    </p>
                    <p className="text-[var(--rca-ink-secondary)] line-clamp-1">{post.excerpt}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    href={`/journal/${post.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => openExistingEditor(post)}
                    className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    Edit &amp; Media
                  </button>
                  <select
                    value={post.status}
                    aria-label={`Status for ${post.title}`}
                    onChange={(e) => {
                      const nextStatus = e.target.value as EntityStatus;
                      if (nextStatus === post.status) return;
                      askConfirm({
                        title: 'Update Journal Status?',
                        message: `Change status for "${post.title}" from "${post.status}" to "${nextStatus}"?`,
                        confirmLabel: 'Confirm & Save',
                        onConfirm: async () => {
                          try {
                            await onSavePost({ ...post, status: nextStatus });
                            onNotify(`Updated status for "${post.title}".`);
                          } catch (err: unknown) {
                            onError(
                              err instanceof Error ? err.message : 'Unable to update status.'
                            );
                          }
                        },
                      });
                    }}
                    className="border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  >
                    {['draft', 'live', 'hidden', 'archived'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Journal "${post.title}"?`,
                        message: `This will permanently delete "${post.title}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeletePost(post.id);
                            onNotify(`Deleted journal "${post.title}".`);
                          } catch (err: unknown) {
                            onError(
                              err instanceof Error
                                ? err.message
                                : 'Unable to delete journal post.'
                            );
                          }
                        },
                      })
                    }
                    aria-label={`Delete ${post.title}`}
                    className="border border-red-200 p-1.5 text-[var(--rca-danger)] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
        </>
      )}

      {/* Journal Editor Drawer */}
      {editing && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex justify-end">
          <div className="bg-[var(--rca-card)] w-full max-w-3xl h-full overflow-y-auto p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-4">
              <div>
                <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                  Journal Editor
                </p>
                <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                  {editing.title || 'New Journal Article'}
                </h3>
              </div>
              <button type="button" onClick={() => setEditing(null)} aria-label="Close journal editor">
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Title *</label>
                  <input
                    value={editing.title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setEditing({
                        ...editing,
                        title: nextTitle,
                        slug:
                          editing.slug.startsWith('journal-essay-') || !editing.slug
                            ? slugify(nextTitle)
                            : editing.slug,
                      });
                    }}
                    placeholder="Article headline..."
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">URL Slug *</label>
                  <input
                    value={editing.slug}
                    onChange={(e) => setEditing({ ...editing, slug: sanitizeSlugInput(e.target.value) })}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Category</label>
                  <input
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Status</label>
                  <select
                    value={editing.status}
                    onChange={(e) =>
                      setEditing({ ...editing, status: e.target.value as EntityStatus })
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  >
                    <option value="live">live</option>
                    <option value="draft">draft</option>
                    <option value="hidden">hidden</option>
                    <option value="archived">archived</option>
                  </select>
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">Author</label>
                  <input
                    value={editing.author}
                    onChange={(e) => setEditing({ ...editing, author: e.target.value })}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                    Published Date
                  </label>
                  <input
                    type="date"
                    value={editing.publishedAt}
                    onChange={(e) => setEditing({ ...editing, publishedAt: e.target.value })}
                    className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                  Short Excerpt
                </label>
                <textarea
                  rows={2}
                  value={editing.excerpt}
                  onChange={(e) => setEditing({ ...editing, excerpt: e.target.value })}
                  placeholder="Brief 1-2 sentence summary shown on journal cards..."
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                  Article Body (separate paragraphs with blank line)
                </label>
                <textarea
                  rows={8}
                  value={editing.body}
                  onChange={(e) => setEditing({ ...editing, body: e.target.value })}
                  placeholder="Write the full journal story..."
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2 leading-relaxed"
                />
              </div>

              {/* Multi-Photo & Multi-Video Uploader */}
              <div className="border-t border-[var(--rca-border)] pt-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                      Photos &amp; Videos ({editing.media?.length || 0})
                    </p>
                    <p className="text-[11px] text-[var(--rca-ink-muted)] mt-0.5">
                      Upload multiple photos or MP4/WebM videos for this journal. First image is used as cover.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setCloudPickerOpen(true)}
                      className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                    >
                      <Cloud className="h-3.5 w-3.5" />
                      <span>Select from Cloud</span>
                    </button>
                    <label className="rca-btn-primary px-3 py-1.5 text-[10px] cursor-pointer">
                      {uploading ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      <span>{uploading ? 'Uploading to Cloud...' : 'Upload Photos / Videos'}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/*,video/mp4,video/webm"
                        className="sr-only"
                        disabled={uploading}
                        onChange={async (e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = '';
                          if (!files.length) return;
                          setUploading(true);
                          try {
                            const added: JournalMediaItem[] = [];
                            for (const file of files) {
                              const res = await uploadMedia(file, 'journal');
                              added.push({
                                url: res.url,
                                alt: editing.title || file.name,
                                kind: file.type.startsWith('video/') ? 'video' : 'image',
                              });
                            }
                            setEditing((prev) =>
                              prev
                                ? { ...prev, media: [...(prev.media || []), ...added] }
                                : prev
                            );
                            onNotify(`Added ${added.length} media item(s) to journal.`);
                          } catch (err: unknown) {
                            onError(err instanceof Error ? err.message : 'Upload failed.');
                          } finally {
                            setUploading(false);
                          }
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          media: [
                            ...(editing.media || []),
                            { url: '', alt: editing.title || 'Journal media', kind: 'image' },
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

                {!editing.media || editing.media.length === 0 ? (
                  <div className="border border-dashed border-[var(--rca-border-strong)] p-5 text-center text-[11px] text-[var(--rca-ink-muted)]">
                    No photos or videos attached yet. Click &ldquo;Upload Photos / Videos&rdquo; to select multiple files.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {editing.media.map((m, idx) => (
                      <div
                        key={`jnl-m-${idx}`}
                        className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)]">
                            Media #{idx + 1} {idx === 0 ? '· Cover' : ''}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <select
                              value={m.kind}
                              onChange={(e) => {
                                const list = [...(editing.media || [])];
                                list[idx] = { ...m, kind: e.target.value as 'image' | 'video' };
                                setEditing({ ...editing, media: list });
                              }}
                              className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2 py-1 text-[11px]"
                            >
                              <option value="image">Photo</option>
                              <option value="video">Video</option>
                            </select>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => {
                                const list = [...(editing.media || [])];
                                [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
                                setEditing({ ...editing, media: list });
                              }}
                              className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1 disabled:opacity-30"
                              aria-label="Move up"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === (editing.media?.length || 1) - 1}
                              onClick={() => {
                                const list = [...(editing.media || [])];
                                [list[idx], list[idx + 1]] = [list[idx + 1], list[idx]];
                                setEditing({ ...editing, media: list });
                              }}
                              className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1 disabled:opacity-30"
                              aria-label="Move down"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const list = (editing.media || []).filter((_, i) => i !== idx);
                                setEditing({ ...editing, media: list });
                              }}
                              className="border border-red-200 bg-[var(--rca-card)] p-1 text-[var(--rca-danger)]"
                              aria-label="Remove media"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="flex gap-3 items-start">
                          <div className="h-16 w-20 shrink-0 border border-[var(--rca-border)] bg-[var(--rca-card)] overflow-hidden flex items-center justify-center">
                            {m.url ? (
                              isVideoUrl(m.url, m.kind) ? (
                                <video src={m.url} className="h-full w-full object-cover" muted />
                              ) : (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={m.url} alt={m.alt || editing.title} className="h-full w-full object-cover" />
                              )
                            ) : (
                              <ImageIcon className="h-5 w-5 text-[var(--rca-ink-muted)]" />
                            )}
                          </div>
                          <div className="flex-1 space-y-2 min-w-0">
                            <input
                              value={m.url}
                              placeholder="Paste photo/video URL..."
                              onChange={(e) => {
                                const list = [...(editing.media || [])];
                                list[idx] = { ...m, url: e.target.value };
                                setEditing({ ...editing, media: list });
                              }}
                              className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
                            />
                            <input
                              value={m.alt}
                              placeholder="Caption / description..."
                              onChange={(e) => {
                                const list = [...(editing.media || [])];
                                list[idx] = { ...m, alt: e.target.value };
                                setEditing({ ...editing, media: list });
                              }}
                              className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-[11px]"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--rca-border)] flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="rca-btn-primary px-6 py-2 text-xs"
              >
                {saving ? 'Saving...' : 'Save Journal'}
              </button>
            </div>
          </div>
        </div>
      )}

      <CloudMediaPickerModal
        open={cloudPickerOpen}
        onClose={() => setCloudPickerOpen(false)}
        mediaAssets={mediaAssets}
        accept="all"
        uploadFolder="journal"
        onUploadMedia={uploadMedia}
        onDeleteMedia={onDeleteMedia}
        onSelect={(asset) => {
          if (!editing) return;
          const nextMedia: JournalMediaItem[] = [
            ...(editing.media || []),
            { url: asset.url, alt: editing.title || asset.name, kind: asset.kind },
          ];
          setEditing({
            ...editing,
            media: nextMedia,
            coverImage: editing.coverImage || asset.url,
          });
          onNotify(`Attached "${asset.name}" from Cloud.`);
        }}
      />
    </div>
  );
}
