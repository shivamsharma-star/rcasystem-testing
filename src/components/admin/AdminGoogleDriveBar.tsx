'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Cloud, Copy, ExternalLink, Film, Image as ImageIcon, Loader2, RefreshCw, Search, Trash2, Upload } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import type { MediaAssetRecord } from '@/types/rca';

interface AdminGoogleDriveBarProps {
  serverDriveReady: boolean;
  mediaAssets: MediaAssetRecord[];
  onUploadMedia: (file: File, folder: 'hero-media' | 'catalogue' | 'journal' | 'reels') => Promise<{ url: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
  onRefresh: () => Promise<void>;
}

export function AdminGoogleDriveBar({
  serverDriveReady,
  mediaAssets,
  onUploadMedia,
  onDeleteMedia,
  onNotify,
  onError,
  onRefresh,
}: AdminGoogleDriveBarProps) {
  const { user, driveConnected, connectDriveWithGoogle } = useAuth();
  const [connecting, setConnecting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadingName, setUploadingName] = useState('');
  const [uploadFolder, setUploadFolder] = useState<'catalogue' | 'hero-media' | 'journal' | 'reels'>('catalogue');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredAssets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return mediaAssets;
    return mediaAssets.filter((a) => `${a.name} ${a.folder}`.toLowerCase().includes(q));
  }, [mediaAssets, searchQuery]);

  const isConnected = serverDriveReady || driveConnected;

  const handleReconnect = async () => {
    setConnecting(true);
    try {
      const ok = await connectDriveWithGoogle();
      await onRefresh();
      if (ok) {
        onNotify('Cloud storage connected via your Google Sign-In session.');
      } else {
        onError('Cloud authorization was cancelled. Please grant permission on the Google popup.');
      }
    } catch (err: unknown) {
      onError(err instanceof Error ? err.message : 'Unable to connect Cloud storage');
    } finally {
      setConnecting(false);
    }
  };

  return (
    <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[var(--rca-gold-text)]" />
            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              Cloud Media Vault
            </p>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
            Cloud Storage (Images &amp; Videos)
          </h2>
          <p className="text-xs text-[var(--rca-ink-secondary)]">
            All uploaded images and videos are saved securely in Cloud Storage and linked directly to your gallery.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.14em] ${
              isConnected
                ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]'
                : 'border-amber-500/40 bg-amber-500/10 text-amber-600'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              {isConnected
                ? `Cloud Connected${user?.email ? ` (${user.email})` : ''}`
                : 'Cloud Not Connected'}
            </span>
          </span>

          <button
            type="button"
            onClick={handleReconnect}
            disabled={connecting}
            className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3.5 py-2 font-ui text-[11px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${connecting ? 'animate-spin' : ''}`} />
            <span>{connecting ? 'Connecting...' : isConnected ? 'Refresh Cloud' : 'Connect Cloud'}</span>
          </button>
        </div>
      </div>

      {/* Quick Upload Any Image / Video to Cloud */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
            Target Category:
          </span>
          <select
            value={uploadFolder}
            onChange={(e) =>
              setUploadFolder(e.target.value as 'catalogue' | 'hero-media' | 'journal' | 'reels')
            }
            className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
          >
            <option value="catalogue">Catalogue Artwork</option>
            <option value="hero-media">Hero Media</option>
            <option value="journal">Journal / Blog</option>
            <option value="reels">Reels Video</option>
          </select>
        </div>

        <label className="rca-btn-primary px-4 py-2 text-xs cursor-pointer">
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          <span>{uploading ? `Uploading ${uploadingName}...` : 'Upload Image / Video to Cloud'}</span>
          <input
            type="file"
            accept="image/*,video/*"
            className="sr-only"
            disabled={uploading}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              setUploading(true);
              setUploadingName(file.name);
              try {
                const res = await onUploadMedia(file, uploadFolder);
                onNotify(`Uploaded "${file.name}" to Cloud Storage (${res.url}).`);
              } catch (err: unknown) {
                onError(err instanceof Error ? err.message : 'Cloud upload failed');
              } finally {
                setUploading(false);
                setUploadingName('');
              }
            }}
          />
        </label>
      </div>

      {uploading && (
        <div className="flex items-center gap-2.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-4 py-2.5 text-xs text-[var(--rca-ink)]">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--rca-gold-text)] shrink-0" />
          <span>Uploading <strong>{uploadingName}</strong> to Cloud... Please wait.</span>
        </div>
      )}

      {/* Drive Media Assets Grid */}
      {mediaAssets.length === 0 ? (
        <p className="text-xs text-[var(--rca-ink-muted)] py-6 text-center">
          No Cloud media assets logged yet. Upload any image or video above or from Catalogue/Journals.
        </p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="h-3.5 w-3.5 absolute left-2.5 top-2 text-[var(--rca-ink-muted)]" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter uploaded files..."
                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] pl-8 pr-2.5 py-1.5 text-xs"
              />
            </div>
            <span className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-muted)]">
              Showing {filteredAssets.length} of {mediaAssets.length} files
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[420px] overflow-y-auto pr-1">
            {filteredAssets.map((asset) => {
              const isVideo = asset.mimeType?.startsWith('video/');
              const previewUrl = resolveMediaUrl(asset.url);
              const isConfirming = confirmDeleteId === asset.id;
              const isDeleting = deletingId === asset.id;
              return (
                <div
                  key={asset.id}
                  className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-3 flex items-center gap-3 text-xs"
                >
                  <div className="h-14 w-14 shrink-0 border border-[var(--rca-border)] bg-[var(--rca-card)] flex items-center justify-center overflow-hidden">
                    {isVideo ? (
                      <Film className="h-5 w-5 text-[var(--rca-gold-text)]" />
                    ) : previewUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={previewUrl} alt={asset.name} className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon className="h-5 w-5 text-[var(--rca-ink-muted)]" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="font-medium text-[var(--rca-ink)] truncate">{asset.name}</p>
                    <p className="text-[10px] font-ui uppercase tracking-[0.1em] text-[var(--rca-ink-muted)]">
                      {asset.folder} · {(asset.sizeBytes / 1024).toFixed(0)} KB
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(previewUrl || asset.url);
                            setCopiedId(asset.id);
                            window.setTimeout(() => setCopiedId(null), 2000);
                          } catch {}
                        }}
                        className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2 py-0.5 text-[10px] hover:border-[var(--rca-gold)]"
                      >
                        <Copy className="h-2.5 w-2.5" />
                        <span>{copiedId === asset.id ? 'Copied' : 'Copy Link'}</span>
                      </button>
                      {previewUrl && (
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] underline text-[var(--rca-ink-secondary)]"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {asset.webViewLink && (
                        <a
                          href={asset.webViewLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] underline text-[var(--rca-gold-text)]"
                        >
                          <span>Drive</span>
                          <ExternalLink className="h-2.5 w-2.5" />
                        </a>
                      )}
                      {onDeleteMedia && !isConfirming && (
                        <button
                          type="button"
                          disabled={isDeleting}
                          onClick={() => setConfirmDeleteId(asset.id)}
                          className="inline-flex items-center gap-1 border border-red-400/50 bg-[var(--rca-card)] px-2 py-0.5 text-[10px] text-[var(--rca-danger)] hover:bg-red-500/10"
                          title="Delete from Google Drive & Cloud Gallery"
                        >
                          {isDeleting ? (
                            <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-2.5 w-2.5" />
                          )}
                          <span>Delete</span>
                        </button>
                      )}
                      {onDeleteMedia && isConfirming && (
                        <span className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={async () => {
                              setDeletingId(asset.id);
                              try {
                                await onDeleteMedia(asset);
                                setConfirmDeleteId(null);
                              } catch (err: unknown) {
                                onError(err instanceof Error ? err.message : 'Unable to delete file from Drive');
                              } finally {
                                setDeletingId(null);
                              }
                            }}
                            className="border border-red-600 bg-red-600 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-red-700"
                          >
                            {isDeleting ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting}
                            onClick={() => setConfirmDeleteId(null)}
                            className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-1.5 py-0.5 text-[10px]"
                          >
                            Cancel
                          </button>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
