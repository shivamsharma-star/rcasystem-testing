'use client';

import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  Edit3,
  HelpCircle,
  Loader2,
  MapPin,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import {
  formatWorkshopDateRange,
  getWorkshopStartDate,
  validateWorkshopDateRange,
} from '@/lib/workshopDates';
import { CloudMediaPickerModal } from './CloudMediaPickerModal';
import type {
  CityRecord,
  EntityStatus,
  MediaAssetRecord,
  WorkshopConfig,
  WorkshopEventRecord,
  WorkshopFaq,
  WorkshopFormatCard,
  WorkshopRegistrationRecord,
  WorkshopType,
} from '@/types/rca';

export type WorkshopSubTab = 'events' | 'cities' | 'config';

interface AdminWorkshopsSectionProps {
  config: WorkshopConfig;
  cities: CityRecord[];
  events: WorkshopEventRecord[];
  registrations: WorkshopRegistrationRecord[];
  mediaAssets?: MediaAssetRecord[];
  loadingSubTab?: boolean;
  onSubTabChange?: (subTab: WorkshopSubTab) => void;
  onEnsureMediaLoaded?: () => void;
  uploadMedia?: (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels'
  ) => Promise<{ url: string; provider: string }>;
  onDeleteMedia?: (asset: MediaAssetRecord) => Promise<void>;
  onUpdateConfig: (next: WorkshopConfig) => void;
  onSaveConfig: (next: WorkshopConfig) => Promise<void>;
  onSaveEvent: (ev: WorkshopEventRecord) => Promise<void>;
  onDeleteEvent: (id: string) => Promise<void>;
  onSaveCity: (city: CityRecord) => Promise<void>;
  onDeleteCity: (id: string) => Promise<void>;
  onOpenRegistrationsForEvent: (eventId: string) => void;
  notify: (msg: string) => void;
  setError: (msg: string) => void;
  onRequestConfirm?: (opts: {
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: 'default' | 'danger';
    onConfirm: () => Promise<void>;
  }) => void;
}

const DEFAULT_FORMAT_CARDS: WorkshopFormatCard[] = [
  {
    key: 'private',
    subtitle: 'Personalised 2–3 day experience',
    title: 'Private Workshops',
    description: 'Curated group sessions for families, celebrations, and studio cohorts.',
  },
  {
    key: 'online',
    subtitle: 'Scheduled live learning',
    title: 'Online Workshops',
    description: 'Interactive live sessions with material list & guided resin techniques.',
  },
  {
    key: 'offline',
    subtitle: 'In-person events and tour',
    title: 'Offline Workshops',
    description: 'Hands-on batches hosted across Indian cities with studio materials included.',
  },
];

export function AdminWorkshopsSection({
  config,
  cities,
  events,
  registrations,
  mediaAssets = [],
  loadingSubTab = false,
  onSubTabChange,
  onEnsureMediaLoaded,
  uploadMedia,
  onDeleteMedia,
  onUpdateConfig,
  onSaveConfig,
  onSaveEvent,
  onDeleteEvent,
  onSaveCity,
  onDeleteCity,
  onOpenRegistrationsForEvent,
  notify,
  setError,
  onRequestConfirm,
}: AdminWorkshopsSectionProps) {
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
  const [subTab, setSubTab] = useState<WorkshopSubTab>('events');
  const [savingConfig, setSavingConfig] = useState(false);
  const [savingEvent, setSavingEvent] = useState(false);

  // Add Private Theme input
  const [newThemeName, setNewThemeName] = useState('');

  // Add Offer inputs
  const [newOfferTitle, setNewOfferTitle] = useState('');
  const [newOfferTerms, setNewOfferTerms] = useState('');

  // Add FAQ inputs
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');

  // Add City inputs
  const [newCityName, setNewCityName] = useState('');
  const [newCityState, setNewCityState] = useState('');

  // New / Editing Workshop Event state
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [cloudPickerOpen, setCloudPickerOpen] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);

  useEffect(() => {
    if (cloudPickerOpen) {
      onEnsureMediaLoaded?.();
    }
  }, [cloudPickerOpen, onEnsureMediaLoaded]);
  const [evForm, setEvForm] = useState<Partial<WorkshopEventRecord>>({
    title: '',
    type: 'offline',
    theme: 'Lotus Pond',
    city: 'Bengaluru',
    venue: '',
    date: '',
    startDate: '',
    endDate: '',
    startTime: '11:00',
    endTime: '15:00',
    feeInr: null,
    description: '',
    seatsNote: 'Limited seats · Materials included',
    coverImage: '',
    status: 'live',
  });

  const formatCards: WorkshopFormatCard[] =
    config?.formatCards && config.formatCards.length > 0
      ? config.formatCards
      : DEFAULT_FORMAT_CARDS;

  const commitConfig = async (nextConfig: WorkshopConfig, message = 'Workshops page settings saved.') => {
    setSavingConfig(true);
    try {
      onUpdateConfig(nextConfig);
      await onSaveConfig(nextConfig);
      notify(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workshop configuration');
    } finally {
      setSavingConfig(false);
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setNewEventOpen(false);
    setEvForm({
      title: '',
      type: 'offline',
      theme: 'Lotus Pond',
      city: 'Bengaluru',
      venue: '',
      date: '',
      startDate: '',
      endDate: '',
      startTime: '11:00',
      endTime: '15:00',
      feeInr: null,
      description: '',
      seatsNote: 'Limited seats · Materials included',
      coverImage: '',
      status: 'live',
    });
  };

  const startEditEvent = (ev: WorkshopEventRecord) => {
    const start = getWorkshopStartDate(ev);
    const end = (ev.endDate || start).trim();
    setNewEventOpen(true);
    setEditingEventId(ev.id);
    setEvForm({ ...ev, date: start, startDate: start, endDate: end });
  };

  const handleSaveEventForm = async () => {
    if (savingEvent) return;
    const rawStart = (evForm.startDate || evForm.date || '').trim();
    if (!evForm.title?.trim() || !rawStart) {
      setError('Workshop Title and Start Date are required.');
      return;
    }
    const dateCheck = validateWorkshopDateRange(rawStart, evForm.endDate);
    if (!dateCheck.ok) {
      setError(dateCheck.error);
      return;
    }
    setSavingEvent(true);
    try {
      const payload: WorkshopEventRecord = {
        id: editingEventId || `ws_${Date.now()}`,
        title: evForm.title.trim(),
        type: (evForm.type as WorkshopType) || 'offline',
        theme: evForm.theme?.trim() || 'Resin Art',
        city: evForm.city?.trim() || 'Bengaluru',
        venue: evForm.venue?.trim() || 'To be confirmed upon registration',
        date: dateCheck.startDate,
        startDate: dateCheck.startDate,
        endDate: dateCheck.endDate,
        startTime: evForm.startTime?.trim() || '11:00',
        endTime: evForm.endTime?.trim() || '15:00',
        feeInr: evForm.feeInr != null && String(evForm.feeInr) !== '' ? Number(evForm.feeInr) : null,
        description: evForm.description?.trim() || 'Guided resin & mixed-media session.',
        seatsNote: evForm.seatsNote?.trim() || '',
        coverImage: evForm.coverImage?.trim() || undefined,
        status: (evForm.status as EntityStatus) || 'live',
      };
      await onSaveEvent(payload);
      notify(editingEventId ? `Updated "${payload.title}".` : `Created workshop "${payload.title}".`);
      resetEventForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save workshop event');
    } finally {
      setSavingEvent(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation for Lazy Sub-Feature Loading */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--rca-border)] pb-3">
        {(
          [
            ['events', `Events & Batches (${events.length})`],
            ['cities', `Tour Cities (${cities.length})`],
            ['config', 'Page Copy, Tiers, Offers & FAQs'],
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
          <span>Loading workshop {subTab}...</span>
        </div>
      )}

      {subTab === 'config' && (
        <>
          {/* Top Save Header */}
          <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 flex flex-wrap items-center justify-between gap-4 shadow-xs">
            <div>
              <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                Complete Workshops CMS
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                Workshops Page Content, Tiers, Offers &amp; FAQs
              </h2>
              <p className="text-xs text-[var(--rca-ink-muted)] mt-0.5">
                Every section on the public Workshops page—header copy, format cards, offers, private themes, tiers, and FAQs—is editable here.
              </p>
            </div>
            <button
              type="button"
              onClick={() => commitConfig(config, 'All workshop page settings saved.')}
              disabled={savingConfig}
              className="rca-btn-primary rounded-xl px-5 py-2.5 text-xs inline-flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{savingConfig ? 'Saving...' : 'Save Page Config & FAQs'}</span>
            </button>
          </div>

          {/* 1. Page Header & Top 3 Showcase Cards */}
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5">
        <div className="flex items-center gap-2 border-b border-[var(--rca-border)] pb-3">
          <Sparkles className="h-4 w-4 text-[var(--rca-gold-text)]" />
          <h3 className="font-display text-xl text-[var(--rca-ink)]">
            Page Header &amp; 3 Format Cards (Private / Online / Offline)
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-ui uppercase tracking-wider text-[10px] mb-1">
              Page Eyebrow
            </label>
            <input
              value={config.pageEyebrow ?? 'Studio Learning · Private · Online · Offline'}
              onChange={(e) => onUpdateConfig({ ...config, pageEyebrow: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-ui uppercase tracking-wider text-[10px] mb-1">
              Page Title
            </label>
            <input
              value={config.pageTitle ?? 'Resin & Mixed-Media Workshops'}
              onChange={(e) => onUpdateConfig({ ...config, pageTitle: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block font-ui uppercase tracking-wider text-[10px] mb-1">
              Page Intro Subtitle
            </label>
            <textarea
              rows={2}
              value={
                config.pageSubtitle ??
                'Explore hands-on studio cohorts across Indian cities, live interactive online sessions, and bespoke private workshops curated for celebrations and creative teams.'
              }
              onChange={(e) => onUpdateConfig({ ...config, pageSubtitle: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {formatCards.map((card, idx) => (
            <div key={card.key} className="rounded-xl border border-[var(--rca-border)] p-4 space-y-2 text-xs">
              <p className="font-ui text-[10px] uppercase tracking-widest text-[var(--rca-gold-text)]">
                Format Card: {card.key}
              </p>
              <input
                value={card.subtitle}
                onChange={(e) => {
                  const nextCards = [...formatCards];
                  nextCards[idx] = { ...card, subtitle: e.target.value };
                  onUpdateConfig({ ...config, formatCards: nextCards });
                }}
                placeholder="Small Eyebrow Subtitle"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
              <input
                value={card.title}
                onChange={(e) => {
                  const nextCards = [...formatCards];
                  nextCards[idx] = { ...card, title: e.target.value };
                  onUpdateConfig({ ...config, formatCards: nextCards });
                }}
                placeholder="Card Heading"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-medium"
              />
              <textarea
                rows={2}
                value={card.description}
                onChange={(e) => {
                  const nextCards = [...formatCards];
                  nextCards[idx] = { ...card, description: e.target.value };
                  onUpdateConfig({ ...config, formatCards: nextCards });
                }}
                placeholder="Description"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
            </div>
          ))}
        </div>
      </section>

      {/* 2. Studio Notes & Offers */}
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
        <h3 className="font-display text-xl text-[var(--rca-ink)]">Studio Notes &amp; Offers</h3>
        <div className="space-y-3">
          {config.offers.map((offer, idx) => (
            <div
              key={offer.id}
              className="rounded-xl border border-[var(--rca-border)] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs"
            >
              <div className="md:col-span-4">
                <input
                  value={offer.title}
                  onChange={(e) => {
                    const next = [...config.offers];
                    next[idx] = { ...offer, title: e.target.value };
                    onUpdateConfig({ ...config, offers: next });
                  }}
                  placeholder="Offer Title"
                  className="w-full rounded-lg border border-[var(--rca-border-strong)] px-3 py-1.5 font-medium"
                />
              </div>
              <div className="md:col-span-6">
                <input
                  value={offer.terms}
                  onChange={(e) => {
                    const next = [...config.offers];
                    next[idx] = { ...offer, terms: e.target.value };
                    onUpdateConfig({ ...config, offers: next });
                  }}
                  placeholder="Offer Terms / Note"
                  className="w-full rounded-lg border border-[var(--rca-border-strong)] px-3 py-1.5"
                />
              </div>
              <div className="md:col-span-2 flex items-center justify-end gap-2">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={offer.active}
                    onChange={(e) => {
                      const next = [...config.offers];
                      next[idx] = { ...offer, active: e.target.checked };
                      onUpdateConfig({ ...config, offers: next });
                    }}
                  />
                  <span>Active</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const next = config.offers.filter((_, i) => i !== idx);
                    onUpdateConfig({ ...config, offers: next });
                  }}
                  className="p-1.5 text-[var(--rca-danger)] hover:bg-red-50 rounded-lg"
                  aria-label="Delete offer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs pt-2 border-t border-[var(--rca-border)]">
          <input
            value={newOfferTitle}
            onChange={(e) => setNewOfferTitle(e.target.value)}
            placeholder="New Note / Offer Title..."
            className="sm:col-span-4 rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
          />
          <input
            value={newOfferTerms}
            onChange={(e) => setNewOfferTerms(e.target.value)}
            placeholder="Offer description / terms..."
            className="sm:col-span-6 rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
          />
          <button
            type="button"
            onClick={() => {
              if (!newOfferTitle.trim()) return;
              const nextOffers = [
                ...config.offers,
                {
                  id: `offer_${Date.now()}`,
                  title: newOfferTitle.trim(),
                  terms: newOfferTerms.trim() || 'Special studio offer.',
                  active: true,
                },
              ];
              onUpdateConfig({ ...config, offers: nextOffers });
              setNewOfferTitle('');
              setNewOfferTerms('');
            }}
            className="sm:col-span-2 rca-btn-secondary rounded-xl px-3 py-2 text-xs"
          >
            + Add Offer
          </button>
        </div>
      </section>

      {/* 3. Private Workshop Config, Themes & Billing Tiers */}
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5">
        <h3 className="font-display text-xl text-[var(--rca-ink)]">
          Private Workshops · Themes &amp; Tiers
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="block font-ui text-[10px] uppercase tracking-wider mb-1">
              Section Eyebrow
            </label>
            <input
              value={config.privateSectionEyebrow ?? 'Private Workshops'}
              onChange={(e) => onUpdateConfig({ ...config, privateSectionEyebrow: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-ui text-[10px] uppercase tracking-wider mb-1">
              Section Heading
            </label>
            <input
              value={config.privateSectionTitle ?? 'Bespoke Group Sessions & Corporate Offsites'}
              onChange={(e) => onUpdateConfig({ ...config, privateSectionTitle: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block font-ui text-[10px] uppercase tracking-wider mb-1">
              CTA Button Text
            </label>
            <input
              value={config.privateCtaLabel ?? 'Enquire for Private Workshop'}
              onChange={(e) => onUpdateConfig({ ...config, privateCtaLabel: e.target.value })}
              className="w-full rounded-xl border border-[var(--rca-border-strong)] px-3 py-2"
            />
          </div>
        </div>

        {/* Private Themes */}
        <div className="space-y-2 text-xs">
          <p className="font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
            Available Private Workshop Themes
          </p>
          <div className="flex flex-wrap gap-2">
            {config.privateThemes.map((t, idx) => (
              <span
                key={`${t}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-3 py-1"
              >
                <span>{t}</span>
                <button
                  type="button"
                  onClick={() => {
                    const next = config.privateThemes.filter((_, i) => i !== idx);
                    onUpdateConfig({ ...config, privateThemes: next });
                  }}
                  className="text-[var(--rca-danger)] hover:opacity-75"
                  aria-label={`Remove theme ${t}`}
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2 max-w-md pt-1">
            <input
              value={newThemeName}
              onChange={(e) => setNewThemeName(e.target.value)}
              placeholder="Add theme (e.g. Floral Keepsake Resin)"
              className="flex-1 rounded-xl border border-[var(--rca-border-strong)] px-3 py-1.5"
            />
            <button
              type="button"
              onClick={() => {
                if (!newThemeName.trim()) return;
                onUpdateConfig({
                  ...config,
                  privateThemes: [...config.privateThemes, newThemeName.trim()],
                });
                setNewThemeName('');
              }}
              className="rca-btn-secondary rounded-xl px-4 py-1.5 text-xs"
            >
              Add Theme
            </button>
          </div>
        </div>

        {/* Private Tiers */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {config.privateTiers.map((tier, idx) => (
            <div key={tier.size} className="rounded-xl border border-[var(--rca-border)] p-4 space-y-2 text-xs">
              <p className="font-ui text-[10px] uppercase tracking-wider text-[var(--rca-gold-text)]">
                Tier: {tier.size}
              </p>
              <input
                value={tier.label}
                onChange={(e) => {
                  const next = [...config.privateTiers];
                  next[idx] = { ...tier, label: e.target.value };
                  onUpdateConfig({ ...config, privateTiers: next });
                }}
                placeholder="Tier Label"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-medium"
              />
              <input
                value={tier.participantRange}
                onChange={(e) => {
                  const next = [...config.privateTiers];
                  next[idx] = { ...tier, participantRange: e.target.value };
                  onUpdateConfig({ ...config, privateTiers: next });
                }}
                placeholder="Participant range"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
              <input
                type="number"
                placeholder="Minimum Billing INR (blank = studio quote)"
                value={tier.minimumBillingInr ?? ''}
                onChange={(e) => {
                  const next = [...config.privateTiers];
                  next[idx] = {
                    ...tier,
                    minimumBillingInr: e.target.value ? Number(e.target.value) : null,
                  };
                  onUpdateConfig({ ...config, privateTiers: next });
                }}
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
              <input
                value={tier.notes}
                onChange={(e) => {
                  const next = [...config.privateTiers];
                  next[idx] = { ...tier, notes: e.target.value };
                  onUpdateConfig({ ...config, privateTiers: next });
                }}
                placeholder="Notes"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
            </div>
          ))}
        </div>
      </section>

      {/* 4. Workshop FAQs Editor (Questions & Answers) */}
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rca-border)] pb-3">
          <div className="flex items-center gap-2">
            <HelpCircle className="h-4 w-4 text-[var(--rca-gold-text)]" />
            <h3 className="font-display text-xl text-[var(--rca-ink)]">
              Workshop Frequently Asked Questions ({config.faqs.length})
            </h3>
          </div>
          <input
            value={config.faqTitle ?? 'Workshop Frequently Asked Questions'}
            onChange={(e) => onUpdateConfig({ ...config, faqTitle: e.target.value })}
            placeholder="FAQ Section Title"
            className="rounded-xl border border-[var(--rca-border-strong)] px-3 py-1.5 text-xs w-full sm:w-72"
          />
        </div>

        <div className="space-y-3">
          {config.faqs.map((faq: WorkshopFaq, idx: number) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-ui text-[10px] uppercase tracking-wider text-[var(--rca-gold-text)]">
                  Question #{idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => {
                      const next = [...config.faqs];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      onUpdateConfig({ ...config, faqs: next });
                    }}
                    className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] disabled:opacity-30"
                    aria-label="Move FAQ up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === config.faqs.length - 1}
                    onClick={() => {
                      const next = [...config.faqs];
                      [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                      onUpdateConfig({ ...config, faqs: next });
                    }}
                    className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] disabled:opacity-30"
                    aria-label="Move FAQ down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = config.faqs.filter((_, i) => i !== idx);
                      onUpdateConfig({ ...config, faqs: next });
                    }}
                    className="p-1 text-[var(--rca-danger)] hover:bg-red-50 rounded"
                    aria-label="Delete FAQ"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <input
                value={faq.question}
                onChange={(e) => {
                  const next = [...config.faqs];
                  next[idx] = { ...faq, question: e.target.value };
                  onUpdateConfig({ ...config, faqs: next });
                }}
                placeholder="Question"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2 font-medium"
              />
              <textarea
                rows={2}
                value={faq.answer}
                onChange={(e) => {
                  const next = [...config.faqs];
                  next[idx] = { ...faq, answer: e.target.value };
                  onUpdateConfig({ ...config, faqs: next });
                }}
                placeholder="Answer"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
          ))}
        </div>

        {/* Add New FAQ */}
        <div className="rounded-xl border border-dashed border-[var(--rca-border-strong)] p-4 space-y-2.5 text-xs">
          <p className="font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
            Add New Question &amp; Answer
          </p>
          <input
            value={newFaqQuestion}
            onChange={(e) => setNewFaqQuestion(e.target.value)}
            placeholder="Enter question..."
            className="w-full rounded-lg border border-[var(--rca-border-strong)] px-3 py-2"
          />
          <textarea
            rows={2}
            value={newFaqAnswer}
            onChange={(e) => setNewFaqAnswer(e.target.value)}
            placeholder="Enter detailed answer..."
            className="w-full rounded-lg border border-[var(--rca-border-strong)] px-3 py-2"
          />
          <button
            type="button"
            onClick={() => {
              if (!newFaqQuestion.trim() || !newFaqAnswer.trim()) {
                setError('Please enter both a FAQ question and an answer.');
                return;
              }
              const nextFaqs = [
                ...config.faqs,
                { question: newFaqQuestion.trim(), answer: newFaqAnswer.trim() },
              ];
              onUpdateConfig({ ...config, faqs: nextFaqs });
              setNewFaqQuestion('');
              setNewFaqAnswer('');
              notify('FAQ added (remember to click "Save Page Config & FAQs").');
            }}
            className="rca-btn-secondary rounded-xl px-4 py-2 text-xs"
          >
            + Add FAQ Item
          </button>
        </div>
      </section>
        </>
      )}

      {/* 5. Workshop Cities Manager */}
      {subTab === 'cities' && (
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-[var(--rca-gold-text)]" />
          <h3 className="font-display text-xl text-[var(--rca-ink)]">Workshop Cities ({cities.length})</h3>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {cities.map((c) => (
            <div
              key={c.id}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-3 py-1.5"
            >
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: `${c.active ? 'Deactivate' : 'Activate'} City "${c.name}"?`,
                    message: `Save "${c.name}" as ${c.active ? 'inactive' : 'active'} for workshop tours?`,
                    confirmLabel: 'Confirm & Save',
                    onConfirm: async () => {
                      try {
                        await onSaveCity({ ...c, active: !c.active });
                        notify(`Updated city "${c.name}".`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to update city');
                      }
                    },
                  })
                }
                className={c.active ? 'font-medium text-[var(--rca-ink)]' : 'line-through text-[var(--rca-ink-muted)]'}
                title="Toggle active city"
              >
                {c.name}
                {c.state ? ` (${c.state})` : ''}
              </button>
              <button
                type="button"
                onClick={() =>
                  askConfirm({
                    title: `Delete City "${c.name}"?`,
                    message: `This will remove "${c.name}" from workshop tour cities. Are you sure?`,
                    confirmLabel: 'Yes, Delete',
                    tone: 'danger',
                    onConfirm: async () => {
                      try {
                        await onDeleteCity(c.id);
                        notify(`Deleted city "${c.name}".`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to delete city');
                      }
                    },
                  })
                }
                className="text-[var(--rca-danger)] hover:opacity-75"
                aria-label={`Delete city ${c.name}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 text-xs max-w-xl">
          <input
            value={newCityName}
            onChange={(e) => setNewCityName(e.target.value)}
            placeholder="City name (e.g. Pune)"
            className="flex-1 rounded-xl border border-[var(--rca-border-strong)] px-3 py-1.5"
          />
          <input
            value={newCityState}
            onChange={(e) => setNewCityState(e.target.value)}
            placeholder="State (e.g. Maharashtra)"
            className="flex-1 rounded-xl border border-[var(--rca-border-strong)] px-3 py-1.5"
          />
          <button
            type="button"
            onClick={async () => {
              if (!newCityName.trim()) return;
              const cityLabel = newCityName.trim();
              const slug = cityLabel.toLowerCase().replace(/[^a-z0-9]+/g, '-');
              try {
                await onSaveCity({
                  id: `city-${slug}-${Date.now()}`,
                  name: cityLabel,
                  state: newCityState.trim() || 'India',
                  active: true,
                });
                setNewCityName('');
                setNewCityState('');
                notify(`Added city "${cityLabel}".`);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to add city');
              }
            }}
            className="rca-btn-secondary rounded-xl px-4 py-1.5 text-xs"
          >
            + Add City
          </button>
        </div>
      </section>
      )}

      {/* 6. Workshop Events List & Inline Full Editor */}
      {subTab === 'events' && (
      <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-[var(--rca-ink)]">
            Workshop Events ({events.length})
          </h3>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onOpenRegistrationsForEvent('all')}
              className="rca-btn-secondary rounded-xl px-4 py-2 text-xs"
            >
              View Registrations ({registrations.length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (newEventOpen && !editingEventId) resetEventForm();
                else {
                  resetEventForm();
                  setNewEventOpen(true);
                }
              }}
              className="rca-btn-primary rounded-xl px-4 py-2 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Workshop</span>
            </button>
          </div>
        </div>

        {newEventOpen && (
          <div className="rounded-xl border border-[var(--rca-gold)]/50 bg-[var(--rca-canvas-warm)] p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="sm:col-span-3 flex items-center justify-between pb-1 border-b border-[var(--rca-border)]">
              <p className="font-ui text-[11px] uppercase tracking-wider text-[var(--rca-gold-text)]">
                {editingEventId ? `Editing Workshop: ${evForm.title}` : 'Create New Workshop Event'}
              </p>
              <button type="button" onClick={resetEventForm} className="underline text-[var(--rca-ink-muted)]">
                Cancel
              </button>
            </div>
            <input
              value={evForm.title || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Workshop Title *"
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            />
            <select
              value={evForm.type || 'offline'}
              onChange={(e) => setEvForm((p) => ({ ...p, type: e.target.value as WorkshopType }))}
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            >
              <option value="offline">Offline</option>
              <option value="online">Online</option>
              <option value="private">Private</option>
            </select>
            <input
              value={evForm.theme || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, theme: e.target.value }))}
              placeholder="Theme (e.g. Lotus Pond)"
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            />
            <input
              value={evForm.city || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, city: e.target.value }))}
              placeholder="City (or Online)"
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            />
            <input
              value={evForm.venue || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, venue: e.target.value }))}
              placeholder="Venue / Meeting Link"
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2 sm:col-span-2"
            />
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={evForm.startDate || evForm.date || ''}
                onChange={(e) => {
                  const nextStart = e.target.value;
                  setEvForm((p) => {
                    const prevEnd = (p.endDate || '').trim();
                    const keepEnd = prevEnd && prevEnd >= nextStart ? prevEnd : nextStart;
                    return { ...p, date: nextStart, startDate: nextStart, endDate: keepEnd };
                  });
                }}
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                End Date (Optional · 1-day default)
              </label>
              <input
                type="date"
                min={evForm.startDate || evForm.date || undefined}
                value={evForm.endDate || ''}
                onChange={(e) => setEvForm((p) => ({ ...p, endDate: e.target.value }))}
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                Display Range Preview
              </label>
              <div className="rounded-lg border border-[var(--rca-border)] bg-white/70 px-3 py-2 text-[var(--rca-ink-secondary)] font-medium min-h-[34px] flex items-center">
                {evForm.startDate || evForm.date
                  ? formatWorkshopDateRange(evForm.startDate || evForm.date, evForm.endDate)
                  : 'Select start date'}
              </div>
            </div>
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                Start Time (per day, IST)
              </label>
              <input
                value={evForm.startTime || ''}
                onChange={(e) => setEvForm((p) => ({ ...p, startTime: e.target.value }))}
                placeholder="Start Time (e.g. 11:00)"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                End Time (per day, IST)
              </label>
              <input
                value={evForm.endTime || ''}
                onChange={(e) => setEvForm((p) => ({ ...p, endTime: e.target.value }))}
                placeholder="End Time (e.g. 15:00)"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
            <div className="space-y-1">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                Fee INR (blank = on enquiry)
              </label>
              <input
                type="number"
                value={evForm.feeInr ?? ''}
                onChange={(e) =>
                  setEvForm((p) => ({ ...p, feeInr: e.target.value ? Number(e.target.value) : null }))
                }
                placeholder="Fee INR (leave blank for on enquiry)"
                className="w-full rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
              />
            </div>
            <input
              value={evForm.seatsNote || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, seatsNote: e.target.value }))}
              placeholder="Seats / Materials note"
              className="rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2 sm:col-span-3"
            />
            <div className="sm:col-span-3 space-y-2">
              <label className="block font-ui text-[10px] uppercase tracking-wider text-[var(--rca-ink-muted)]">
                Workshop Cover Image / Video (Optional)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  value={evForm.coverImage || ''}
                  onChange={(e) => setEvForm((p) => ({ ...p, coverImage: e.target.value }))}
                  placeholder="Paste URL, Select from Cloud, or Upload new image/video"
                  className="flex-1 min-w-[200px] rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
                />
                <button
                  type="button"
                  onClick={() => setCloudPickerOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 font-ui text-[10px] uppercase tracking-wider text-[var(--rca-gold-text)]"
                >
                  <Cloud className="h-3.5 w-3.5" />
                  <span>Select from Cloud</span>
                </button>
                {uploadMedia && (
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2 cursor-pointer font-ui text-[10px] uppercase tracking-wider">
                    {uploadingCover ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                    <span>{uploadingCover ? 'Uploading...' : 'Upload New'}</span>
                    <input
                      type="file"
                      accept="image/*,video/mp4,video/webm"
                      className="sr-only"
                      disabled={uploadingCover}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setUploadingCover(true);
                        try {
                          const res = await uploadMedia(file, 'catalogue');
                          setEvForm((p) => ({ ...p, coverImage: res.url }));
                          notify(`Uploaded "${file.name}" to Cloud.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Upload failed');
                        } finally {
                          setUploadingCover(false);
                        }
                      }}
                    />
                  </label>
                )}
              </div>
              {evForm.coverImage && (
                <div className="mt-1 h-24 w-36 overflow-hidden rounded-lg border border-[var(--rca-border)] bg-black/5">
                  {/\.(mp4|webm|mov)(\?|$)/i.test(evForm.coverImage) ? (
                    <video
                      src={resolveMediaUrl(evForm.coverImage)}
                      muted
                      playsInline
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveMediaUrl(evForm.coverImage)}
                      alt="Workshop cover preview"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
              )}
            </div>
            <textarea
              rows={2}
              value={evForm.description || ''}
              onChange={(e) => setEvForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Full workshop description..."
              className="sm:col-span-3 rounded-lg border border-[var(--rca-border-strong)] bg-white px-3 py-2"
            />
            <div className="sm:col-span-3 flex justify-end gap-2">
              <button
                type="button"
                disabled={savingEvent}
                onClick={handleSaveEventForm}
                className="rca-btn-primary rounded-xl px-5 py-2 text-xs disabled:opacity-60"
              >
                {savingEvent
                  ? 'Saving...'
                  : editingEventId
                  ? 'Update Workshop Event'
                  : 'Create Workshop Event'}
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-[var(--rca-border)]">
          {events.map((ev) => {
            const regCount = registrations.filter(
              (r) => r.eventId === ev.id || r.eventTitle === ev.title
            ).length;
            return (
              <div key={ev.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <p className="font-display text-lg text-[var(--rca-ink)]">{ev.title}</p>
                  <p className="text-[var(--rca-ink-muted)]">
                    {formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)} ({ev.startTime}–{ev.endTime} IST) · {ev.city} · {ev.type}
                    {ev.feeInr != null ? ` · ₹${ev.feeInr.toLocaleString('en-IN')}` : ' · Fee on enquiry'}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEditEvent(ev)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5 hover:border-[var(--rca-gold)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenRegistrationsForEvent(ev.id)}
                    className="rounded-lg border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                  >
                    Registrations ({regCount})
                  </button>
                  <select
                    value={ev.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as EntityStatus;
                      if (nextStatus === ev.status) return;
                      askConfirm({
                        title: `Update Workshop Status?`,
                        message: `Change status for "${ev.title}" from "${ev.status}" to "${nextStatus}"?`,
                        confirmLabel: 'Confirm & Save',
                        onConfirm: async () => {
                          try {
                            await onSaveEvent({ ...ev, status: nextStatus });
                            notify(`Updated ${ev.title} status`);
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'Unable to update workshop status'
                            );
                          }
                        },
                      });
                    }}
                    className="rounded-lg border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  >
                    {['draft', 'live', 'archived', 'hidden'].map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      askConfirm({
                        title: `Delete Workshop "${ev.title}"?`,
                        message: `This will permanently delete "${ev.title}". Are you sure?`,
                        confirmLabel: 'Yes, Delete',
                        tone: 'danger',
                        onConfirm: async () => {
                          try {
                            await onDeleteEvent(ev.id);
                            notify(`Deleted workshop "${ev.title}".`);
                          } catch (err) {
                            setError(
                              err instanceof Error ? err.message : 'Unable to delete workshop'
                            );
                          }
                        },
                      })
                    }
                    className="rounded-lg border border-red-200 p-1.5 text-[var(--rca-danger)]"
                    aria-label={`Delete ${ev.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      <CloudMediaPickerModal
        open={cloudPickerOpen}
        onClose={() => setCloudPickerOpen(false)}
        mediaAssets={mediaAssets}
        accept="all"
        uploadFolder="catalogue"
        onUploadMedia={uploadMedia}
        onDeleteMedia={onDeleteMedia}
        onSelect={(asset) => {
          setEvForm((p) => ({ ...p, coverImage: asset.url }));
          notify(`Selected "${asset.name}" from Cloud.`);
        }}
      />
    </div>
  );
}
