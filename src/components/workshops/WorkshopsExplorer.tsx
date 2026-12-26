'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronDown, Clock, Lock, MapPin, X } from 'lucide-react';
import type {
  CityRecord,
  CustomFormField,
  WorkshopConfig,
  WorkshopEventRecord,
  WorkshopType,
} from '@/types/rca';
import { DEFAULT_WORKSHOP_FORM_FIELDS } from '@/lib/formDefaults';
import { trackEvent } from '@/lib/analytics';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { formatWorkshopDateRange, getWorkshopStartDate } from '@/lib/workshopDates';
import { useAuth } from '@/components/auth/AuthProvider';
import { SignInRequiredBanner } from '@/components/auth/SignInRequiredBanner';
import {
  saveWorkshopRegistrationDirectToFirestore,
  updateClientUserProfileInFirestore,
} from '@/lib/firebase/clientSync';

interface WorkshopsExplorerProps {
  config: WorkshopConfig;
  cities: CityRecord[];
  events: WorkshopEventRecord[];
  formFields?: CustomFormField[];
}

export function WorkshopsExplorer({
  config,
  cities,
  events,
  formFields = DEFAULT_WORKSHOP_FORM_FIELDS,
  initialEventId,
}: WorkshopsExplorerProps & { initialEventId?: string }) {
  const { user, profile, previewStaffEmail, getAuthHeaders } = useAuth();
  const isSignedIn = Boolean(user || previewStaffEmail);
  const verifiedName = user?.displayName || profile?.displayName || '';
  const verifiedEmail = user?.email || profile?.email || '';
  const [activeTab, setActiveTab] = useState<'all' | WorkshopType>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [registerTarget, setRegisterTarget] = useState<WorkshopEventRecord | null>(null);
  const [privateEnquiryOpen, setPrivateEnquiryOpen] = useState(false);

  const [name, setName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [notes, setNotes] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const prefilledPhoneRef = useRef(false);

  const activeFormFields = useMemo(
    () => [...formFields].filter((f) => f.active).sort((a, b) => a.order - b.order),
    [formFields]
  );

  useEffect(() => {
    if (registerTarget) {
      setLocation((prev) => prev || registerTarget.city || '');
      setPreferredDate((prev) => prev || (registerTarget.date && registerTarget.date !== 'TBD' ? registerTarget.date : ''));
      setPreferredTime((prev) => prev || registerTarget.startTime || '');
    }
  }, [registerTarget]);

  useEffect(() => {
    if (verifiedName) setName(verifiedName);
    if (verifiedEmail) setEmail(verifiedEmail);
    if (!prefilledPhoneRef.current && profile?.whatsappNumber) {
      setWhatsapp((prev) => prev || profile.whatsappNumber || '');
      prefilledPhoneRef.current = true;
    }
  }, [verifiedName, verifiedEmail, profile]);

  const liveEvents = useMemo(
    () => events.filter((e) => e.status === 'live'),
    [events]
  );

  useEffect(() => {
    if (!initialEventId) return;
    const match = liveEvents.find((ev) => ev.id === initialEventId);
    if (match) setRegisterTarget(match);
  }, [initialEventId, liveEvents]);

  const cleanAdminCopy = (text?: string | null) =>
    (text || '')
      .replace(/\(?\s*(?:fee|venue|minimum billing|editable).*?admin.*?\)\.?/gi, '')
      .replace(/editable studio offer terms\.?/gi, '')
      .trim();

  const publicOffers = useMemo(
    () =>
      (config.offers || []).filter(
        (o) => o.active && !/editable studio offer|admin\s*>\s*workshops/i.test(`${o.title} ${o.terms}`)
      ),
    [config.offers]
  );
  const archivedEvents = useMemo(
    () => events.filter((e) => e.status === 'archived'),
    [events]
  );

  const filteredLive = useMemo(() => {
    return liveEvents.filter((ev) => {
      if (activeTab !== 'all' && ev.type !== activeTab) return false;
      if (cityFilter !== 'all' && ev.city.toLowerCase() !== cityFilter.toLowerCase()) return false;
      return true;
    });
  }, [liveEvents, activeTab, cityFilter]);

  const eventsByMonth = useMemo(() => {
    const map = new Map<string, WorkshopEventRecord[]>();
    for (const ev of filteredLive) {
      const monthKey = getWorkshopStartDate(ev).slice(0, 7); // YYYY-MM
      const arr = map.get(monthKey) || [];
      arr.push(ev);
      map.set(monthKey, arr);
    }
    return Array.from(map.entries());
  }, [filteredLive]);

  const submitRegistration = async (e: React.FormEvent, mode: 'event' | 'private') => {
    e.preventDefault();
    if (!isSignedIn) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const headers = await getAuthHeaders();
      const finalName = verifiedName || name;
      const finalEmail = verifiedEmail || email;
      const res = await fetch('/api/workshops/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          mode,
          eventId: registerTarget?.id,
          eventTitle: registerTarget?.title || 'Private Workshop Enquiry',
          workshopType: mode === 'private' ? 'private' : registerTarget?.type || 'offline',
          city: location || registerTarget?.city || 'N/A',
          eventDate:
            preferredDate ||
            (registerTarget
              ? formatWorkshopDateRange(
                  registerTarget.startDate || registerTarget.date,
                  registerTarget.endDate
                )
              : 'TBD'),
          customerName: finalName,
          whatsappNumber: whatsapp,
          email: finalEmail,
          location,
          preferredDate,
          preferredTime,
          notes,
          customAnswers,
        }),
      });
      const json = (await res.json()) as {
        id?: string;
        message?: string;
        error?: string;
        persistedToFirestore?: boolean;
      };
      if (!res.ok) {
        setFeedback({ ok: false, text: json.error || 'Unable to submit registration.' });
      } else {
        if (user?.uid && !json.persistedToFirestore) {
          try {
            await saveWorkshopRegistrationDirectToFirestore({
              id: json.id || `wsreg_${Date.now()}`,
              userId: user.uid,
              eventId: registerTarget?.id || 'private-workshop',
              eventTitle: registerTarget?.title || 'Private Workshop Enquiry',
              workshopType: mode === 'private' ? 'private' : registerTarget?.type || 'offline',
              city: location || registerTarget?.city || 'N/A',
              eventDate:
            preferredDate ||
            (registerTarget
              ? formatWorkshopDateRange(
                  registerTarget.startDate || registerTarget.date,
                  registerTarget.endDate
                )
              : 'TBD'),
              customerName: finalName,
              email: finalEmail,
              whatsappNumber: whatsapp,
              location: location || undefined,
              preferredDate: preferredDate || undefined,
              preferredTime: preferredTime || undefined,
              notes: notes.trim() || 'Workshop registration request',
              customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
              status: 'new',
              createdAt: new Date().toISOString(),
            });
            await updateClientUserProfileInFirestore(user.uid, { whatsappNumber: whatsapp });
          } catch {}
        }
        trackEvent('workshop_register', {
          workshop_title: registerTarget?.title || 'Private Workshop',
          workshop_type: mode === 'private' ? 'private' : registerTarget?.type,
        });
        setFeedback({ ok: true, text: json.message || 'Registration request received.' });
        setNotes('');
        setCustomAnswers({});
      }
    } catch {
      setFeedback({ ok: false, text: 'Network error. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-12 md:py-20">
      <div className="rca-container space-y-16">
        {/* Header */}
        <div className="max-w-3xl space-y-4">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            {config.pageEyebrow || 'Studio Learning · Private · Online · Offline'}
          </p>
          <h1 className="font-display italic text-4xl sm:text-5xl text-[var(--rca-ink)]">
            {config.pageTitle || 'Art workshops'}
          </h1>
          <p className="text-base leading-relaxed text-[var(--rca-ink-secondary)]">
            {config.pageSubtitle ||
              'Explore hands-on studio cohorts across Indian cities, live interactive online sessions, and bespoke private workshops curated for celebrations and creative teams.'}
          </p>
        </div>

        {/* Top 3-Card Category Selector */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-label="Workshop Formats">
          {(config.formatCards && config.formatCards.length > 0
            ? config.formatCards
            : ([
                {
                  key: 'private',
                  title: 'Private Workshops',
                  subtitle: 'Personalised 2–3 day experience',
                  description: 'Curated group sessions for families, celebrations, and studio cohorts.',
                },
                {
                  key: 'online',
                  title: 'Online Workshops',
                  subtitle: 'Scheduled live learning',
                  description: 'Interactive live sessions with material list & guided resin techniques.',
                },
                {
                  key: 'offline',
                  title: 'Offline Workshops',
                  subtitle: 'In-person events and tour',
                  description: 'Hands-on batches hosted across Indian cities with studio materials included.',
                },
              ] as const)
          ).map((card) => {
            const isSelected = activeTab === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setActiveTab((prev) => (prev === card.key ? 'all' : card.key))}
                className={`text-left rounded-2xl border p-6 transition-all ${
                  isSelected
                    ? 'border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] shadow-sm'
                    : 'border-[var(--rca-border)] bg-[var(--rca-card)] hover:border-[var(--rca-gold)]'
                }`}
              >
                <p className="font-ui text-[10px] uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
                  {card.subtitle}
                </p>
                <h2 className="mt-1.5 font-display text-2xl text-[var(--rca-ink)]">{card.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-[var(--rca-ink-secondary)]">
                  {card.description}
                </p>
              </button>
            );
          })}
        </section>

        {/* Active Offers (hidden when no public offer or only internal placeholder copy) */}
        {publicOffers.length > 0 && (
          <section className="border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] p-6 space-y-2">
            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              Current Offer
            </p>
            {publicOffers.map((offer) => (
              <div key={offer.id}>
                <h2 className="font-display text-xl text-[var(--rca-ink)]">{offer.title}</h2>
                <p className="text-sm text-[var(--rca-ink-secondary)]">{cleanAdminCopy(offer.terms)}</p>
              </div>
            ))}
          </section>
        )}

        {/* Filter Bar: Format Dropdown, City Dropdown, List vs Calendar */}
        <section className="space-y-8">
          <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] px-5 py-4 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="ws-type-filter"
                  className="font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]"
                >
                  Workshop Format:
                </label>
                <select
                  id="ws-type-filter"
                  value={activeTab}
                  onChange={(e) =>
                    setActiveTab(e.target.value as 'all' | 'offline' | 'online' | 'private')
                  }
                  className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
                >
                  <option value="all">All Sessions (Offline, Online &amp; Private)</option>
                  <option value="offline">Offline Cities</option>
                  <option value="online">Online Live</option>
                  <option value="private">Private Groups</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="ws-city-filter"
                  className="font-ui text-[11px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]"
                >
                  City:
                </label>
                <select
                  id="ws-city-filter"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
                >
                  <option value="all">All Cities</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">

              <div className="flex border border-[var(--rca-border)]">
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 font-ui text-[11px] uppercase tracking-[0.14em] ${
                    viewMode === 'list' ? 'bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium' : 'bg-[var(--rca-card)] text-[var(--rca-ink)]'
                  }`}
                >
                  List
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('calendar')}
                  className={`px-3 py-1.5 font-ui text-[11px] uppercase tracking-[0.14em] ${
                    viewMode === 'calendar' ? 'bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium' : 'bg-[var(--rca-card)] text-[var(--rca-ink)]'
                  }`}
                >
                  Calendar
                </button>
              </div>
            </div>
          </div>

          {/* Private Workshop Section (shown on All or Private) */}
          {(activeTab === 'all' || activeTab === 'private') && (
            <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)] mb-1">
                    {config.privateSectionEyebrow || 'Private Workshops'}
                  </p>
                  <h2 className="font-display italic text-3xl text-[var(--rca-ink)]">
                    Private &amp; Corporate Workshops
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    setPrivateEnquiryOpen(true);
                  }}
                  className="rca-btn-primary rounded-full px-6 py-3 text-xs"
                >
                  {config.privateCtaLabel || 'Enquire for Private Workshop'}
                </button>
              </div>

              <div>
                <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] mb-2">
                  Available Themes
                </p>
                <div className="flex flex-wrap gap-2">
                  {config.privateThemes.map((t) => (
                    <span
                      key={t}
                      className="border border-[var(--rca-border-strong)] bg-white px-3 py-1 text-xs text-[var(--rca-ink)]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {config.privateTiers.map((tier) => (
                  <div key={tier.size} className="border border-[var(--rca-border)] bg-white p-5 space-y-2">
                    <p className="font-ui text-[11px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                      {tier.size}
                    </p>
                    <h3 className="font-display text-2xl text-[var(--rca-ink)]">{tier.label}</h3>
                    <p className="text-xs text-[var(--rca-ink-secondary)]">{tier.participantRange}</p>
                    <p className="pt-2 text-sm font-medium text-[var(--rca-ink)]">
                      {tier.minimumBillingInr != null
                        ? `Minimum billing: ₹${tier.minimumBillingInr.toLocaleString('en-IN')}`
                        : 'Minimum billing: On studio quote'}
                    </p>
                    {cleanAdminCopy(tier.notes) && (
                      <p className="text-[11px] text-[var(--rca-ink-muted)]">{cleanAdminCopy(tier.notes)}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Online & Offline Events */}
          {activeTab !== 'private' && (
            <>
              {filteredLive.length === 0 ? (
                <div className="border border-[var(--rca-border)] p-10 text-center text-sm text-[var(--rca-ink-secondary)]">
                  No upcoming events match this city or format filter.
                </div>
              ) : viewMode === 'list' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredLive.map((ev) => (
                    <article
                      key={ev.id}
                      className="group rca-card-surface rounded-2xl p-6 flex flex-col justify-between gap-5"
                    >
                      <div className="space-y-3">
                        {ev.coverImage && (
                          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-[var(--rca-surface-muted)]">
                            {/\.(mp4|webm|mov)(\?|$)/i.test(ev.coverImage) ? (
                              <video
                                src={resolveMediaUrl(ev.coverImage)}
                                controls
                                playsInline
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={resolveMediaUrl(ev.coverImage)}
                                alt={ev.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between text-xs font-ui uppercase tracking-[0.14em]">
                          <span className="text-[var(--rca-gold-text)]">{ev.type}</span>
                          <span className="text-[var(--rca-ink-muted)]">{ev.theme}</span>
                        </div>
                        <h3 className="font-display text-2xl text-[var(--rca-ink)]">{ev.title}</h3>
                        <p className="text-sm text-[var(--rca-ink-secondary)] leading-relaxed">
                          {cleanAdminCopy(ev.description)}
                        </p>
                        <ul className="space-y-1.5 pt-2 text-xs text-[var(--rca-ink)]">
                          <li className="flex items-center gap-2">
                            <Calendar className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                            <span>{formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)}</span>
                          </li>
                          <li className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
                            <span>{ev.startTime} – {ev.endTime} IST</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <MapPin className="h-3.5 w-3.5 text-[var(--rca-gold-text)] shrink-0 mt-0.5" />
                            <span>{ev.city} · {ev.venue}</span>
                          </li>
                        </ul>
                      </div>

                      <div className="border-t border-[var(--rca-border)] pt-4 flex items-center justify-between">
                        <span className="text-sm font-medium text-[var(--rca-ink)]">
                          {ev.feeInr != null ? `₹${ev.feeInr.toLocaleString('en-IN')}` : 'Fee on enquiry'}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFeedback(null);
                            setRegisterTarget(ev);
                          }}
                          className="rca-btn-primary px-4 py-2 text-xs"
                        >
                          Request a seat
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="space-y-8">
                  {eventsByMonth.map(([monthKey, monthEvents]) => (
                    <div key={monthKey} className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6">
                      <h3 className="font-display text-2xl text-[var(--rca-ink)] mb-4 border-b border-[var(--rca-border)] pb-2">
                        {monthKey}
                      </h3>
                      <div className="divide-y divide-[var(--rca-border)]">
                        {monthEvents.map((ev) => (
                          <div
                            key={ev.id}
                            className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                          >
                            <div>
                              <p className="font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                                {formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)} · {ev.startTime}–{ev.endTime} IST · {ev.city}
                              </p>
                              <p className="font-display text-xl text-[var(--rca-ink)]">{ev.title}</p>
                              <p className="text-xs text-[var(--rca-ink-secondary)]">{ev.venue}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setFeedback(null);
                                setRegisterTarget(ev);
                              }}
                              className="border border-[var(--rca-ink)] px-4 py-2 font-ui text-xs uppercase tracking-[0.14em] shrink-0"
                            >
                              Request a seat
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {/* FAQs Minimal Accordion */}
        <section className="border-t border-[var(--rca-border)] pt-12">
          <div className="max-w-3xl space-y-6">
            <h2 className="font-display text-3xl text-[var(--rca-ink)]">
              {config.faqTitle || 'Workshop Frequently Asked Questions'}
            </h2>
            <div className="divide-y divide-[var(--rca-border)] border-y border-[var(--rca-border)]">
              {config.faqs.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div key={faq.question} className="py-4">
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full flex items-center justify-between gap-4 text-left"
                    >
                      <span className="font-display text-xl text-[var(--rca-ink)]">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[var(--rca-gold-text)] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm text-[var(--rca-ink-secondary)] leading-relaxed">
                        {faq.answer}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Auto-Archived Past Events */}
        {archivedEvents.length > 0 && (
          <section className="border-t border-[var(--rca-border)] pt-12">
            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-ink-muted)] mb-4">
              Past Editions
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {archivedEvents.map((ev) => (
                <div key={ev.id} className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 flex items-center justify-between">
                  <div>
                    <p className="font-display text-lg text-[var(--rca-ink)]">{ev.title}</p>
                    <p className="text-xs text-[var(--rca-ink-muted)]">
                      {formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)} · {ev.city} · {ev.theme}
                    </p>
                  </div>
                  <span className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] border border-[var(--rca-border)] px-2.5 py-1">
                    Archived
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Registration / Private Enquiry Modal */}
      {(registerTarget || privateEnquiryOpen) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] rounded-t-2xl sm:rounded-none max-w-lg w-full p-6 space-y-4 relative max-h-[90dvh] overflow-y-auto">
            <button
              type="button"
              aria-label="Close registration modal"
              onClick={() => {
                setRegisterTarget(null);
                setPrivateEnquiryOpen(false);
              }}
              className="absolute right-4 top-4 p-1 text-[var(--rca-ink-muted)]"
            >
              <X className="h-5 w-5" />
            </button>

            <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              {privateEnquiryOpen ? 'Private Workshop Enquiry' : 'Workshop Seat Request'}
            </p>
            <h2 className="font-display italic text-2xl text-[var(--rca-ink)]">
              {privateEnquiryOpen
                ? 'Enquire about a private workshop'
                : `Register for ${registerTarget?.title || 'workshop'}`}
            </h2>

            <div>
              <label
                htmlFor="ws-modal-workshop-select"
                className="block text-xs font-ui uppercase tracking-[0.12em] mb-1 text-[var(--rca-ink-muted)]"
              >
                Select Workshop / Cohort
              </label>
              <select
                id="ws-modal-workshop-select"
                value={privateEnquiryOpen ? '__private__' : registerTarget?.id || '__private__'}
                onChange={(e) => {
                  const chosenId = e.target.value;
                  if (chosenId === '__private__') {
                    setRegisterTarget(null);
                    setPrivateEnquiryOpen(true);
                  } else {
                    const matched = liveEvents.find((ev) => ev.id === chosenId) || null;
                    setPrivateEnquiryOpen(false);
                    setRegisterTarget(matched);
                    if (matched) {
                      setLocation(matched.city);
                      setPreferredDate(matched.date);
                    }
                  }
                }}
                className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2.5 text-sm font-medium text-[var(--rca-ink)]"
              >
                {liveEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} — {ev.city} ({formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate)})
                  </option>
                ))}
                <option value="__private__">Private / Bespoke Group Workshop Enquiry</option>
              </select>
            </div>

            <form
              onSubmit={(e) => submitRegistration(e, privateEnquiryOpen ? 'private' : 'event')}
              className="space-y-3"
            >
              <SignInRequiredBanner actionLabel="register for a workshop" />
              {activeFormFields
                .filter((field) => {
                  if (!privateEnquiryOpen && registerTarget) {
                    if (field.key === 'preferredDate' || field.key === 'preferredTime') return false;
                  }
                  return true;
                })
                .map((field) => {
                if (field.key === 'customerName') {
                  return (
                    <div key={field.id}>
                      <label htmlFor="ws-name" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1">
                        {verifiedName ? `${field.label} (Verified)` : field.label} {field.required ? '*' : ''}
                      </label>
                      <div className="relative">
                        <input
                          id="ws-name"
                          required={field.required}
                          value={verifiedName || name}
                          readOnly={Boolean(verifiedName)}
                          disabled={Boolean(verifiedName)}
                          placeholder={field.placeholder || ''}
                          onChange={(e) => {
                            if (!verifiedName) setName(e.target.value);
                          }}
                          className={`w-full border px-3 py-2 text-sm ${
                            verifiedName
                              ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                              : 'border-[var(--rca-border-strong)]'
                          }`}
                        />
                        {verifiedName && (
                          <Lock
                            aria-label="Name locked to Google account"
                            className="h-3.5 w-3.5 absolute right-3 top-2.5 text-[var(--rca-ink-muted)]"
                          />
                        )}
                      </div>
                    </div>
                  );
                }
                if (field.key === 'email') {
                  return (
                    <div key={field.id}>
                      <label htmlFor="ws-email" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1">
                        {verifiedEmail ? `${field.label} (Verified)` : field.label} {field.required ? '*' : ''}
                      </label>
                      <div className="relative">
                        <input
                          id="ws-email"
                          type="email"
                          required={field.required}
                          value={verifiedEmail || email}
                          readOnly={Boolean(verifiedEmail)}
                          disabled={Boolean(verifiedEmail)}
                          placeholder={field.placeholder || ''}
                          onChange={(e) => {
                            if (!verifiedEmail) setEmail(e.target.value);
                          }}
                          className={`w-full border px-3 py-2 text-sm ${
                            verifiedEmail
                              ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                              : 'border-[var(--rca-border-strong)]'
                          }`}
                        />
                        {verifiedEmail && (
                          <Lock
                            aria-label="Email locked to Google account"
                            className="h-3.5 w-3.5 absolute right-3 top-2.5 text-[var(--rca-ink-muted)]"
                          />
                        )}
                      </div>
                    </div>
                  );
                }

                const getValue = () => {
                  if (field.key === 'whatsappNumber') return whatsapp;
                  if (field.key === 'location') return location;
                  if (field.key === 'preferredDate') return preferredDate;
                  if (field.key === 'preferredTime') return preferredTime;
                  if (field.key === 'notes') return notes;
                  return customAnswers[field.label] || '';
                };

                const setValue = (val: string) => {
                  if (field.key === 'whatsappNumber') setWhatsapp(val);
                  else if (field.key === 'location') setLocation(val);
                  else if (field.key === 'preferredDate') setPreferredDate(val);
                  else if (field.key === 'preferredTime') setPreferredTime(val);
                  else if (field.key === 'notes') setNotes(val);
                  else setCustomAnswers((prev) => ({ ...prev, [field.label]: val }));
                };

                return (
                  <div key={field.id}>
                    <label
                      htmlFor={`ws-f-${field.id}`}
                      className="block text-xs font-ui uppercase tracking-[0.12em] mb-1"
                    >
                      {field.label} {field.required ? '*' : ''}
                    </label>
                    {field.type === 'textarea' ? (
                      <textarea
                        id={`ws-f-${field.id}`}
                        rows={2}
                        required={field.required}
                        placeholder={field.placeholder || ''}
                        value={getValue()}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                      />
                    ) : field.type === 'select' ? (
                      <select
                        id={`ws-f-${field.id}`}
                        required={field.required}
                        value={getValue()}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                      >
                        <option value="">Select an option</option>
                        {(field.options || []).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        id={`ws-f-${field.id}`}
                        type={field.type}
                        required={field.required}
                        placeholder={field.placeholder || ''}
                        value={getValue()}
                        onChange={(e) => setValue(e.target.value)}
                        className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-sm"
                      />
                    )}
                  </div>
                );
              })}

              {feedback && (
                <div
                  role="status"
                  className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                    feedback.ok
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-[#1F6E4A]'
                      : 'border-red-500/40 bg-red-500/10 text-[#9E2A2B]'
                  }`}
                >
                  {feedback.ok && (
                    <p className="font-ui text-[11px] font-semibold uppercase tracking-[0.14em] mb-0.5">
                      Submitted ✓
                    </p>
                  )}
                  <p>{feedback.text}</p>
                </div>
              )}
              <button
                type="submit"
                disabled={!isSignedIn || submitting}
                className="w-full rounded-xl rca-btn-primary py-3 text-xs"
              >
                {!isSignedIn
                  ? 'Sign In to Register'
                  : submitting
                  ? 'Sending...'
                  : feedback?.ok
                  ? 'Submitted ✓'
                  : 'Request a seat'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
