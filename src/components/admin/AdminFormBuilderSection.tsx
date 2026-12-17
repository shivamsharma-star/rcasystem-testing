'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Clock,
  Eye,
  EyeOff,
  ListChecks,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  CustomFormField,
  RuntimeFieldType,
  RuntimeFormTarget,
  SiteSettingsHome,
} from '@/types/rca';
import {
  DEFAULT_CONTACT_FORM_FIELDS,
  DEFAULT_ENQUIRY_FORM_FIELDS,
  DEFAULT_WORKSHOP_FORM_FIELDS,
  resolveFormFields,
} from '@/lib/formDefaults';

interface AdminFormBuilderSectionProps {
  siteSettings: SiteSettingsHome;
  useDefaultSettingsRule: boolean;
  onToggleDefaultRule: (enabled: boolean) => void;
  saving: boolean;
  onSaveSettings: (
    nextSettings: SiteSettingsHome,
    msg: string,
    options?: { useDefaultRule?: boolean }
  ) => Promise<void>;
  initialTarget?: RuntimeFormTarget;
}

const TARGET_META: Record<
  RuntimeFormTarget,
  { title: string; subtitle: string; pageHint: string }
> = {
  workshop: {
    title: 'Workshop Registration Form',
    subtitle:
      'Customize Name, Email, WhatsApp, Location, Date, Time, and custom fields shown when visitors register for any workshop.',
    pageHint: 'Live on /workshops (Event & Private Registration modal)',
  },
  enquiry: {
    title: 'Enquiry & Order Request Form',
    subtitle:
      'Customize labels, required rules, and extra attributes (Date, Time, Location, Wall Size, etc.) on the commission & order form.',
    pageHint: 'Live on /order-request',
  },
  contact: {
    title: 'Contact Form (+ CAPTCHA Protected)',
    subtitle:
      'Customize Contact Us attributes (Name, Email, WhatsApp, Subject, Message, plus custom fields). Anti-bot CAPTCHA is automatically enabled.',
    pageHint: 'Live on /contact',
  },
};

const FIELD_TYPE_OPTIONS: { value: RuntimeFieldType; label: string }[] = [
  { value: 'text', label: 'Short Text' },
  { value: 'email', label: 'Email' },
  { value: 'tel', label: 'Phone / WhatsApp' },
  { value: 'date', label: 'Date Picker' },
  { value: 'time', label: 'Time Picker' },
  { value: 'number', label: 'Number' },
  { value: 'textarea', label: 'Paragraph / Address' },
  { value: 'select', label: 'Dropdown Options' },
];

export function AdminFormBuilderSection({
  siteSettings,
  useDefaultSettingsRule,
  onToggleDefaultRule,
  saving,
  onSaveSettings,
  initialTarget = 'workshop',
}: AdminFormBuilderSectionProps) {
  const [target, setTarget] = useState<RuntimeFormTarget>(initialTarget);

  const [drafts, setDrafts] = useState<Record<RuntimeFormTarget, CustomFormField[]>>(() => ({
    workshop: resolveFormFields('workshop', siteSettings),
    enquiry: resolveFormFields('enquiry', siteSettings),
    contact: resolveFormFields('contact', siteSettings),
  }));
  const [optionsTextMap, setOptionsTextMap] = useState<Record<string, string>>({});

  useEffect(() => {
    setDrafts({
      workshop: resolveFormFields('workshop', siteSettings),
      enquiry: resolveFormFields('enquiry', siteSettings),
      contact: resolveFormFields('contact', siteSettings),
    });
  }, [siteSettings]);

  const currentFields = useMemo(
    () => [...drafts[target]].sort((a, b) => a.order - b.order),
    [drafts, target]
  );

  const updateCurrentFields = (updater: (prev: CustomFormField[]) => CustomFormField[]) => {
    setDrafts((prev) => {
      const updated = updater(prev[target]).map((f, idx) => ({ ...f, order: idx + 1 }));
      return { ...prev, [target]: updated };
    });
  };

  const addPresetField = (preset: {
    label: string;
    type: RuntimeFieldType;
    placeholder?: string;
    options?: string[];
  }) => {
    const newField: CustomFormField = {
      id: `${target}_cf_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      label: preset.label,
      type: preset.type,
      placeholder: preset.placeholder || '',
      options: preset.options,
      required: false,
      active: true,
      order: currentFields.length + 1,
      isCore: false,
    };
    updateCurrentFields((prev) => [...prev, newField]);
  };

  const moveField = (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= currentFields.length) return;
    const copy = [...currentFields];
    const temp = copy[index];
    copy[index] = copy[nextIndex];
    copy[nextIndex] = temp;
    updateCurrentFields(() => copy);
  };

  const resetCurrentTarget = () => {
    const defaults =
      target === 'workshop'
        ? DEFAULT_WORKSHOP_FORM_FIELDS
        : target === 'contact'
        ? DEFAULT_CONTACT_FORM_FIELDS
        : DEFAULT_ENQUIRY_FORM_FIELDS;
    setDrafts((prev) => ({
      ...prev,
      [target]: defaults.map((d) => ({ ...d })),
    }));
  };

  const handleSaveAll = async () => {
    const nextEnquiry = drafts.enquiry.map((f, idx) => ({ ...f, order: idx + 1 }));
    const nextWorkshop = drafts.workshop.map((f, idx) => ({ ...f, order: idx + 1 }));
    const nextContact = drafts.contact.map((f, idx) => ({ ...f, order: idx + 1 }));

    const nextSettings: SiteSettingsHome = {
      ...siteSettings,
      useDefaultSettingsRule,
      workshopFormFields: nextWorkshop,
      enquiryFormFields: nextEnquiry,
      contactFormFields: nextContact,
      customFormFields: nextEnquiry.filter((f) => !f.isCore),
    };

    await onSaveSettings(
      nextSettings,
      useDefaultSettingsRule
        ? 'Default Rule enabled (using hardcoded form fields with 0 Firebase reads).'
        : `Saved ${TARGET_META[target].title} & runtime form attributes.`,
      { useDefaultRule: useDefaultSettingsRule }
    );
  };

  const meta = TARGET_META[target];

  return (
    <div className="space-y-6">
      {/* Default Rule Toggle */}
      <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
              {useDefaultSettingsRule ? 'Default Rule ON · 0 DB Reads' : 'Custom DB Mode'}
            </span>
            <p className="font-display text-lg text-[var(--rca-ink)]">
              Default Hardcoded Form Fields
            </p>
          </div>
          <p className="text-xs text-[var(--rca-ink-secondary)]">
            When ON, forms use built-in defaults without querying Firestore. Turn OFF and click Save to store custom fields in Firebase.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={useDefaultSettingsRule}
          onClick={() => onToggleDefaultRule(!useDefaultSettingsRule)}
          className={`relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors ${
            useDefaultSettingsRule
              ? 'border-emerald-600 bg-emerald-600'
              : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
              useDefaultSettingsRule ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Top Form Selector + Save */}
      <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
          <div>
            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              Runtime Dynamic Form Builder
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
              Customize Form Fields &amp; Attributes Live
            </h2>
            <p className="text-xs text-[var(--rca-ink-secondary)] mt-1">
              Rename fields, show/hide attributes (Name, Email, Location, Date, Time, Custom options),
              or toggle Required vs Optional without touching code.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={resetCurrentTarget}
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3.5 py-2 font-ui text-[11px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Defaults</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAll}
              className="rca-btn-primary px-5 py-2.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Form Changes'}</span>
            </button>
          </div>
        </div>

        {/* 3 Form Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {(['workshop', 'enquiry', 'contact'] as const).map((key) => {
            const active = target === key;
            const count = drafts[key].filter((f) => f.active).length;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTarget(key)}
                className={`p-4 text-left border transition-all ${
                  active
                    ? 'border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] shadow-xs'
                    : 'border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] hover:border-[var(--rca-border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                    {count} Active Fields
                  </span>
                  {key === 'contact' && (
                    <span className="border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-ui uppercase text-[var(--rca-success)]">
                      CAPTCHA On
                    </span>
                  )}
                </div>
                <p className="mt-1 font-display text-xl text-[var(--rca-ink)]">
                  {TARGET_META[key].title}
                </p>
                <p className="text-[11px] text-[var(--rca-ink-muted)] mt-0.5">
                  {TARGET_META[key].pageHint}
                </p>
              </button>
            );
          })}
        </div>

        {/* Quick Preset Field Adders */}
        <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink)]">
              {meta.title} — Quick Add Attributes
            </p>
            <span className="text-[11px] text-[var(--rca-ink-muted)]">{meta.subtitle}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                addPresetField({
                  label: 'Location / City',
                  type: 'text',
                  placeholder: 'Enter city or venue address',
                })
              }
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-1.5 text-xs hover:border-[var(--rca-gold)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>+ Location</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addPresetField({
                  label: 'Preferred Date',
                  type: 'date',
                })
              }
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-1.5 text-xs hover:border-[var(--rca-gold)]"
            >
              <Calendar className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>+ Date</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addPresetField({
                  label: 'Preferred Time',
                  type: 'time',
                })
              }
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-1.5 text-xs hover:border-[var(--rca-gold)]"
            >
              <Clock className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>+ Time</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addPresetField({
                  label: 'Session / Preference',
                  type: 'select',
                  options: ['Morning Batch', 'Afternoon Batch', 'Weekend Slot'],
                })
              }
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-1.5 text-xs hover:border-[var(--rca-gold)]"
            >
              <ListChecks className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>+ Dropdown</span>
            </button>
            <button
              type="button"
              onClick={() =>
                addPresetField({
                  label: 'Custom Attribute',
                  type: 'text',
                  placeholder: 'Enter details...',
                })
              }
              className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 text-xs font-medium text-[var(--rca-ink)]"
            >
              <Plus className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>+ Custom Field</span>
            </button>
          </div>
        </div>

        {/* Fields Editor List */}
        <div className="space-y-3">
          {currentFields.map((field, idx) => (
            <div
              key={field.id}
              className={`border p-4 transition-colors ${
                field.active
                  ? 'border-[var(--rca-border-strong)] bg-[var(--rca-card)]'
                  : 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] opacity-65'
              }`}
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end text-xs">
                <div className="md:col-span-3">
                  <div className="flex items-center gap-1.5 mb-1">
                    <label className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-muted)]">
                      Field Label
                    </label>
                    {field.isCore && (
                      <span className="border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)] px-1.5 py-0.5 text-[9px] uppercase font-ui text-[var(--rca-gold-text)]">
                        Core
                      </span>
                    )}
                  </div>
                  <input
                    value={field.label}
                    onChange={(e) =>
                      updateCurrentFields((prev) =>
                        prev.map((item) =>
                          item.id === field.id ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-2.5 py-2"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] mb-1">
                    Input Type
                  </label>
                  <select
                    value={field.type}
                    onChange={(e) =>
                      updateCurrentFields((prev) =>
                        prev.map((item) =>
                          item.id === field.id
                            ? { ...item, type: e.target.value as RuntimeFieldType }
                            : item
                        )
                      )
                    }
                    className="w-full border border-[var(--rca-border-strong)] px-2.5 py-2"
                  >
                    {FIELD_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="block font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] mb-1">
                    {field.type === 'select' ? 'Options (comma-separated)' : 'Placeholder / Hint'}
                  </label>
                  {field.type === 'select' ? (
                    <input
                      value={
                        optionsTextMap[field.id] !== undefined
                          ? optionsTextMap[field.id]
                          : (field.options || []).join(', ')
                      }
                      placeholder="Option 1, Option 2, Option 3"
                      onChange={(e) => {
                        const raw = e.target.value;
                        setOptionsTextMap((prev) => ({ ...prev, [field.id]: raw }));
                        const parsedOptions = raw
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean);
                        updateCurrentFields((prev) =>
                          prev.map((item) =>
                            item.id === field.id
                              ? { ...item, options: parsedOptions }
                              : item
                          )
                        );
                      }}
                      className="w-full border border-[var(--rca-border-strong)] px-2.5 py-2"
                    />
                  ) : (
                    <input
                      value={field.placeholder || ''}
                      placeholder="Optional placeholder"
                      onChange={(e) =>
                        updateCurrentFields((prev) =>
                          prev.map((item) =>
                            item.id === field.id ? { ...item, placeholder: e.target.value } : item
                          )
                        )
                      }
                      className="w-full border border-[var(--rca-border-strong)] px-2.5 py-2"
                    />
                  )}
                </div>

                <div className="md:col-span-4 flex flex-wrap items-center justify-between md:justify-end gap-2">
                  <label className="inline-flex items-center gap-1.5 border border-[var(--rca-border)] px-2.5 py-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) =>
                        updateCurrentFields((prev) =>
                          prev.map((item) =>
                            item.id === field.id ? { ...item, required: e.target.checked } : item
                          )
                        )
                      }
                    />
                    <span className="font-ui text-[10px] uppercase tracking-[0.1em]">Required</span>
                  </label>

                  <button
                    type="button"
                    onClick={() =>
                      updateCurrentFields((prev) =>
                        prev.map((item) =>
                          item.id === field.id ? { ...item, active: !item.active } : item
                        )
                      )
                    }
                    className={`inline-flex items-center gap-1 border px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.1em] ${
                      field.active
                        ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]'
                        : 'border-[var(--rca-border-strong)] text-[var(--rca-ink-muted)]'
                    }`}
                  >
                    {field.active ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    <span>{field.active ? 'Visible' : 'Hidden'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveField(idx, -1)}
                    className="border border-[var(--rca-border)] p-1.5 disabled:opacity-30"
                    title="Move Up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === currentFields.length - 1}
                    onClick={() => moveField(idx, 1)}
                    className="border border-[var(--rca-border)] p-1.5 disabled:opacity-30"
                    title="Move Down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>

                  {!field.isCore && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCurrentFields((prev) => prev.filter((item) => item.id !== field.id))
                      }
                      className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                      title="Delete custom field"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
