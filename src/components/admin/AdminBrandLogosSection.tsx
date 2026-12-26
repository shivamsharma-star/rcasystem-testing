'use client';

import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Cloud, Plus, Trash2, Upload } from 'lucide-react';
import type { BrandLogoItem, MediaAssetRecord } from '@/types/rca';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { isLogoImageUrl } from '@/components/home/BrandLogosBanner';
import { CloudMediaPickerModal } from './CloudMediaPickerModal';

interface AdminBrandLogosSectionProps {
  title: string;
  logos: BrandLogoItem[];
  mediaAssets?: MediaAssetRecord[];
  saving: boolean;
  uploadingMedia: boolean;
  onEnsureMediaLoaded?: () => void;
  onChangeTitle: (value: string) => void;
  onChangeLogos: (next: BrandLogoItem[]) => void;
  onSave: () => Promise<void>;
  onUploadLogo: (file: File) => Promise<{ url: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  notify: (msg: string) => void;
  setError: (msg: string) => void;
}

export function AdminBrandLogosSection({
  title,
  logos,
  mediaAssets = [],
  saving,
  uploadingMedia,
  onEnsureMediaLoaded,
  onChangeTitle,
  onChangeLogos,
  onSave,
  onUploadLogo,
  onDeleteMedia,
  notify,
  setError,
}: AdminBrandLogosSectionProps) {
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newLogoUrl, setNewLogoUrl] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newProjectUrl, setNewProjectUrl] = useState('');
  const [pickerTargetId, setPickerTargetId] = useState<string | null>(null);

  const openPicker = (id: string) => {
    onEnsureMediaLoaded?.();
    setPickerTargetId(id);
  };

  const handleAdd = () => {
    if (!newName.trim()) {
      setError('Partner / Brand Name is required.');
      return;
    }
    const item: BrandLogoItem = {
      id: `brand_${Date.now()}`,
      name: newName.trim(),
      category: newCategory.trim() || 'Partner',
      logoTextOrUrl: newLogoUrl.trim() || newName.trim(),
      ...(newDescription.trim() ? { description: newDescription.trim() } : {}),
      ...(newProjectUrl.trim() ? { projectUrl: newProjectUrl.trim() } : {}),
      order: logos.length + 1,
      active: true,
    };
    onChangeLogos([...logos, item]);
    setNewName('');
    setNewCategory('');
    setNewLogoUrl('');
    setNewDescription('');
    setNewProjectUrl('');
    notify(`Added "${item.name}". Click "Save Logos & Collaborations" to publish.`);
  };

  const updateItem = (id: string, patch: Partial<BrandLogoItem>) => {
    onChangeLogos(logos.map((l) => (l.id === id ? { ...l, ...patch } : l)));
  };

  const moveItem = (idx: number, direction: -1 | 1) => {
    const target = idx + direction;
    if (target < 0 || target >= logos.length) return;
    const next = [...logos];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeLogos(next.map((item, i) => ({ ...item, order: i + 1 })));
  };

  const removeItem = (id: string) => {
    onChangeLogos(
      logos.filter((l) => l.id !== id).map((item, i) => ({ ...item, order: i + 1 }))
    );
  };

  return (
    <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
        <div>
          <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
            Home · /about · /collaborations
          </p>
          <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
            Collaborations &amp; Partner Logos ({logos.length})
          </h2>
          <p className="text-xs text-[var(--rca-ink-muted)] mt-1">
            Upload monochrome SVG or PNG logos (height ~32–40px) for the sleek partner logo wall.
            Entries without a logo URL appear as clickable category cards.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="rca-btn-primary px-6 py-2.5 text-xs shrink-0 disabled:opacity-60"
        >
          {saving ? 'Saving...' : 'Save Logos & Collaborations'}
        </button>
      </div>

      <div className="text-xs">
        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
          Section Heading
        </label>
        <input
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          placeholder="Trusted Across Collector Homes, Design Studios & Architectural Spaces"
          className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
        />
      </div>

      {/* Add New Partner Logo / Category */}
      <div className="rounded-xl border border-dashed border-[var(--rca-gold)]/60 bg-[var(--rca-canvas-warm)] p-5 space-y-3 text-xs">
        <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
          Add Partner Logo or Collaboration Category
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Brand / Partner Name *"
            className="border border-[var(--rca-border-strong)] bg-white px-3 py-2"
          />
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="Category (e.g. Hospitality, Design Studio)"
            className="border border-[var(--rca-border-strong)] bg-white px-3 py-2"
          />
          <input
            value={newProjectUrl}
            onChange={(e) => setNewProjectUrl(e.target.value)}
            placeholder="Project / Link URL (optional)"
            className="border border-[var(--rca-border-strong)] bg-white px-3 py-2"
          />
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <input
              value={newLogoUrl}
              onChange={(e) => setNewLogoUrl(e.target.value)}
              placeholder="Logo SVG / PNG URL (leave blank for text card)"
              className="flex-1 min-w-[200px] border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            />
            <button
              type="button"
              onClick={() => openPicker('__new__')}
              className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span>Cloud</span>
            </button>
            <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] bg-white px-3 py-2 cursor-pointer shrink-0 hover:border-[var(--rca-gold)]">
              <Upload className="h-3.5 w-3.5" />
              <span>{uploadingMedia ? '...' : 'Upload SVG/PNG'}</span>
              <input
                type="file"
                accept="image/svg+xml,image/png,image/webp,image/*"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const res = await onUploadLogo(file);
                    setNewLogoUrl(res.url);
                    notify(`Uploaded "${file.name}"! Click Add Partner to include it.`);
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Logo upload failed');
                  }
                }}
              />
            </label>
          </div>
          <input
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Optional short case study note (shows modal on click)"
            className="border border-[var(--rca-border-strong)] bg-white px-3 py-2"
          />
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleAdd}
            className="rca-btn-secondary px-4 py-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Partner / Logo</span>
          </button>
        </div>
      </div>

      {/* Existing Logos / Cards */}
      <div className="space-y-3 text-xs">
        {logos.map((item, idx) => {
          const isImg = isLogoImageUrl(item.logoTextOrUrl);
          return (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  {isImg ? (
                    <div className="h-10 w-24 shrink-0 rounded-lg border border-[var(--rca-border)] bg-white px-2 py-1 flex items-center justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveMediaUrl(item.logoTextOrUrl)}
                        alt={item.name}
                        className="h-full w-auto max-w-full object-contain grayscale"
                      />
                    </div>
                  ) : (
                    <span className="shrink-0 rounded-full border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] px-2.5 py-0.5 font-ui text-[9px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                      Text Card
                    </span>
                  )}
                  <span className="font-display text-lg text-[var(--rca-ink)] truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="inline-flex items-center gap-1.5 mr-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.active}
                      onChange={(e) => updateItem(item.id, { active: e.target.checked })}
                    />
                    <span>Active</span>
                  </label>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveItem(idx, -1)}
                    aria-label="Move up"
                    className="p-1.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] disabled:opacity-30"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === logos.length - 1}
                    onClick={() => moveItem(idx, 1)}
                    aria-label="Move down"
                    className="p-1.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] disabled:opacity-30"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    aria-label={`Delete ${item.name}`}
                    className="p-1.5 text-[var(--rca-danger)] hover:bg-red-50 rounded"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                <input
                  value={item.name}
                  onChange={(e) => updateItem(item.id, { name: e.target.value })}
                  placeholder="Name"
                  className="border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5"
                />
                <input
                  value={item.category}
                  onChange={(e) => updateItem(item.id, { category: e.target.value })}
                  placeholder="Category"
                  className="border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5"
                />
                <input
                  value={item.projectUrl || ''}
                  onChange={(e) => updateItem(item.id, { projectUrl: e.target.value || undefined })}
                  placeholder="Project URL (optional)"
                  className="border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5"
                />
                <div className="sm:col-span-2 flex flex-wrap gap-2">
                  <input
                    value={item.logoTextOrUrl}
                    onChange={(e) => updateItem(item.id, { logoTextOrUrl: e.target.value })}
                    placeholder="Logo SVG / PNG URL"
                    className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => openPicker(item.id)}
                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2.5 py-1.5 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                  >
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Cloud</span>
                  </button>
                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5 cursor-pointer shrink-0">
                    <Upload className="h-3.5 w-3.5" />
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/svg+xml,image/png,image/webp,image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          const res = await onUploadLogo(file);
                          updateItem(item.id, { logoTextOrUrl: res.url });
                          notify(`Uploaded logo for "${item.name}". Click Save.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Logo upload failed');
                        }
                      }}
                    />
                  </label>
                </div>
                <input
                  value={item.description || ''}
                  onChange={(e) =>
                    updateItem(item.id, { description: e.target.value || undefined })
                  }
                  placeholder="Case study note (optional)"
                  className="border border-[var(--rca-border-strong)] bg-white px-2.5 py-1.5"
                />
              </div>
            </div>
          );
        })}
      </div>

      <CloudMediaPickerModal
        open={pickerTargetId !== null}
        onClose={() => setPickerTargetId(null)}
        mediaAssets={mediaAssets}
        accept="image"
        uploadFolder="catalogue"
        onUploadMedia={(file) => onUploadLogo(file)}
        onDeleteMedia={onDeleteMedia}
        title="Select Partner Logo (SVG / PNG)"
        onSelect={(asset) => {
          if (pickerTargetId === '__new__') {
            setNewLogoUrl(asset.url);
            notify(`Selected "${asset.name}" for new partner logo.`);
          } else if (pickerTargetId) {
            updateItem(pickerTargetId, { logoTextOrUrl: asset.url });
            notify(`Updated logo from Cloud. Click "Save Logos & Collaborations".`);
          }
          setPickerTargetId(null);
        }}
      />
    </section>
  );
}
