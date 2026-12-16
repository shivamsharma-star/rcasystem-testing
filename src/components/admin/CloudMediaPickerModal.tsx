'use client';

import React, { useMemo, useState } from 'react';
import { Check, Cloud, Film, Image as ImageIcon, Loader2, Search, Trash2, Upload, X } from 'lucide-react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import type { MediaAssetRecord } from '@/types/rca';

interface CloudMediaPickerModalProps {
  open: boolean;
  onClose: () => void;
  mediaAssets: MediaAssetRecord[];
  accept?: 'all' | 'image' | 'video';
  uploadFolder?: 'catalogue' | 'hero-media' | 'journal' | 'reels';
  onUploadMedia?: (
    file: File,
    folder: 'catalogue' | 'hero-media' | 'journal' | 'reels'
  ) => Promise<{ url: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  onSelect: (asset: { url: string; name: string; kind: 'image' | 'video' }) => void;
  title?: string;
}

function getAssetKind(asset: MediaAssetRecord): 'image' | 'video' {
  if (
    asset.mimeType?.toLowerCase().startsWith('video/') ||
    /\.(mp4|webm|mov)(\?|$)/i.test(asset.name || asset.url)
  ) {
    return 'video';
  }
  return 'image';
}

export function CloudMediaPickerModal({
  open,
  onClose,
  mediaAssets,
  accept = 'all',
  uploadFolder = 'catalogue',
  onUploadMedia,
  onDeleteMedia,
  onSelect,
  title = 'Select from Cloud Storage',
}: CloudMediaPickerModalProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'image' | 'video'>(accept);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletedIds, setDeletedIds] = useState<Record<string, boolean>>({});

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (mediaAssets || []).filter((asset) => {
      if (deletedIds[asset.id]) return false;
      const kind = getAssetKind(asset);
      if (accept === 'image' && kind !== 'image') return false;
      if (accept === 'video' && kind !== 'video') return false;
      if (kindFilter !== 'all' && kind !== kindFilter) return false;
      if (!q) return true;
      return `${asset.name} ${asset.folder}`.toLowerCase().includes(q);
    });
  }, [mediaAssets, accept, kindFilter, query, deletedIds]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[86vh] flex flex-col rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-[var(--rca-border)] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Cloud className="h-5 w-5 text-[var(--rca-gold-text)]" />
            <div>
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">{title}</h3>
              <p className="text-[11px] text-[var(--rca-ink-muted)]">
                Choose any uploaded image or video from Cloud Storage, or upload a new file.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--rca-border)] p-1.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
            aria-label="Close cloud media picker"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Direct Upload Toolbar */}
        <div className="px-6 py-3.5 border-b border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[200px]">
            <div className="relative flex-1 max-w-xs">
              <Search className="h-3.5 w-3.5 absolute left-3 top-2.5 text-[var(--rca-ink-muted)]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cloud files..."
                className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-white pl-8 pr-3 py-1.5 text-xs"
              />
            </div>

            {accept === 'all' && (
              <select
                value={kindFilter}
                onChange={(e) => setKindFilter(e.target.value as 'all' | 'image' | 'video')}
                className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3 py-1.5 text-xs"
              >
                <option value="all">All Media ({mediaAssets.length})</option>
                <option value="image">Images Only</option>
                <option value="video">Videos Only</option>
              </select>
            )}
          </div>

          {onUploadMedia && (
            <label className="rca-btn-primary rounded-xl px-4 py-2 text-[11px] cursor-pointer">
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5" />
              )}
              <span>{uploading ? 'Uploading to Cloud...' : 'Upload New & Attach'}</span>
              <input
                type="file"
                accept={
                  accept === 'image'
                    ? 'image/*'
                    : accept === 'video'
                    ? 'video/mp4,video/webm,video/*'
                    : 'image/*,video/mp4,video/webm'
                }
                className="sr-only"
                disabled={uploading}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  setUploadError('');
                  setUploading(true);
                  try {
                    const res = await onUploadMedia(file, uploadFolder);
                    const isVideo = file.type.startsWith('video/');
                    onSelect({
                      url: res.url,
                      name: file.name,
                      kind: isVideo ? 'video' : 'image',
                    });
                    onClose();
                  } catch (err) {
                    setUploadError(
                      err instanceof Error ? err.message : 'Unable to upload file to Cloud'
                    );
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
          )}
        </div>

        {uploadError && (
          <p className="px-6 py-2 text-xs text-[var(--rca-danger)] bg-red-500/10 border-b border-red-500/30">
            {uploadError}
          </p>
        )}

        {/* Asset Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--rca-border-strong)] p-12 text-center space-y-2 text-xs text-[var(--rca-ink-muted)]">
              <Cloud className="h-8 w-8 mx-auto text-[var(--rca-gold-text)] opacity-75" />
              <p className="font-medium text-sm text-[var(--rca-ink)]">No matching Cloud media found</p>
              <p>Upload a new image or video above to store and attach it right away.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {filtered.map((asset) => {
                const resolved = resolveMediaUrl(asset.streamUrl || asset.url);
                const kind = getAssetKind(asset);
                const isConfirming = confirmDeleteId === asset.id;
                const isDeleting = deletingId === asset.id;
                return (
                  <div
                    key={asset.id}
                    className="group relative text-left rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] overflow-hidden hover:border-[var(--rca-gold)] hover:shadow-md transition-all flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isConfirming || isDeleting) return;
                        onSelect({
                          url: asset.url,
                          name: asset.name,
                          kind,
                        });
                        onClose();
                      }}
                      className="text-left flex-1 flex flex-col"
                    >
                      <div className="relative aspect-[4/3] w-full bg-black/5 overflow-hidden">
                        {kind === 'video' ? (
                          <video
                            src={resolved}
                            muted
                            playsInline
                            preload="metadata"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolved}
                            alt={asset.name}
                            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        )}
                        <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[9px] font-ui uppercase tracking-wider text-white">
                          {kind === 'video' ? (
                            <Film className="h-2.5 w-2.5 text-[#DFC072]" />
                          ) : (
                            <ImageIcon className="h-2.5 w-2.5 text-[#DFC072]" />
                          )}
                          {kind}
                        </span>
                        {!isConfirming && (
                          <span className="opacity-0 group-hover:opacity-100 absolute inset-0 bg-black/35 flex items-center justify-center transition-opacity pointer-events-none">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#DFC072] px-3 py-1 text-[10px] font-ui font-semibold uppercase tracking-wider text-[#111111]">
                              <Check className="h-3 w-3" /> Select
                            </span>
                          </span>
                        )}
                      </div>
                      <div className="p-2.5">
                        <p className="truncate text-[11px] font-medium text-[var(--rca-ink)]">
                          {asset.name}
                        </p>
                        <p className="truncate text-[10px] text-[var(--rca-ink-muted)]">
                          {asset.folder}
                        </p>
                      </div>
                    </button>

                    {onDeleteMedia && !isConfirming && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(asset.id);
                        }}
                        title="Delete from Cloud & Google Drive"
                        aria-label={`Delete ${asset.name}`}
                        className="absolute right-2 top-2 z-10 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {onDeleteMedia && isConfirming && (
                      <div
                        className="absolute inset-0 z-20 bg-black/85 p-3 flex flex-col items-center justify-center gap-2 text-center"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <p className="text-[11px] font-medium text-white">
                          Delete permanently from Google Drive?
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={async () => {
                              setUploadError('');
                              setDeletingId(asset.id);
                              try {
                                await onDeleteMedia(asset);
                                setDeletedIds((prev) => ({ ...prev, [asset.id]: true }));
                                setConfirmDeleteId(null);
                              } catch (err: unknown) {
                                setUploadError(
                                  err instanceof Error ? err.message : 'Unable to delete file from Drive'
                                );
                                setConfirmDeleteId(null);
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1 text-[10px] font-semibold text-white hover:bg-red-700"
                          >
                            {isDeleting ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Trash2 className="h-3 w-3" />
                            )}
                            <span>{isDeleting ? 'Deleting...' : 'Delete'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-full border border-white/40 px-2.5 py-1 text-[10px] text-white"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
