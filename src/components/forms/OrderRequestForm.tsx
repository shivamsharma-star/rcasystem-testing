'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Lock, MapPin, Plus, Trash2 } from 'lucide-react';
import type {
  ArtworkRecord,
  CustomFormField,
  MasterSize,
  OrderRequestItem,
  ThemeRecord,
} from '@/types/rca';
import { COUNTRIES, getCountryConfig } from '@/data/countries';
import { suggestLocationFromPincode } from '@/data/pincodes';
import { useAuth } from '@/components/auth/AuthProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { SignInRequiredBanner } from '@/components/auth/SignInRequiredBanner';
import {
  saveEnquiryDirectToFirestore,
  updateClientUserProfileInFirestore,
} from '@/lib/firebase/clientSync';
import { trackEvent } from '@/lib/analytics';
import { LocationMapPicker } from './LocationMapPicker';

interface OrderRequestFormProps {
  artworks: ArtworkRecord[];
  themes: ThemeRecord[];
  sizes: MasterSize[];
  customFormFields?: CustomFormField[];
  initialArtworkSlug?: string;
  initialVariantId?: string;
  initialType?: 'order_request' | 'consultation';
}

export function OrderRequestForm({
  artworks,
  themes,
  sizes,
  customFormFields = [],
  initialArtworkSlug,
  initialVariantId,
  initialType = 'order_request',
}: OrderRequestFormProps) {
  const { user, profile, previewStaffEmail, getAuthHeaders } = useAuth();
  const isSignedIn = Boolean(user || previewStaffEmail);
  const verifiedName = user?.displayName || profile?.displayName || '';
  const liveArtworks = useMemo(
    () => artworks.filter((a) => a.status === 'live'),
    [artworks]
  );
  const themeMap = useMemo(() => new Map(themes.map((t) => [t.id, t])), [themes]);
  const sizeMap = useMemo(() => new Map(sizes.map((s) => [s.id, s])), [sizes]);

  const buildItemForArtwork = (
    artwork: ArtworkRecord | undefined,
    preferredVariantId?: string
  ): OrderRequestItem => {
    if (!artwork) {
      return {
        artworkId: '',
        artworkName: '',
        themeName: '',
        variantId: 'custom',
        sizeInches: 'Custom / To be confirmed with studio',
        quantity: 1,
      };
    }
    const variant =
      artwork.variants.find((v) => v.id === preferredVariantId) || artwork.variants[0];
    const master = variant?.sizeId ? sizeMap.get(variant.sizeId) : undefined;
    const sizeLabel = variant
      ? variant.sizeInches || master?.dimensionsInches || `${variant.name} (Inches TBD)`
      : 'Custom / To be confirmed with studio';

    return {
      artworkId: artwork.id,
      artworkName: artwork.name,
      themeName: themeMap.get(artwork.themeId)?.name || '',
      variantId: variant?.id || 'custom',
      sizeInches: sizeLabel,
      quantity: 1,
    };
  };

  const initialArtwork =
    liveArtworks.find(
      (a) =>
        a.slug === initialArtworkSlug ||
        a.id === initialArtworkSlug ||
        a.name.toLowerCase() === initialArtworkSlug?.toLowerCase()
    ) || liveArtworks[0];

  const [enquiryMode, setEnquiryMode] = useState<'quick' | 'full'>(
    initialType === 'consultation' ? 'full' : 'quick'
  );
  const [requestType, setRequestType] = useState<'order_request' | 'consultation'>(initialType);
  const [customerName, setCustomerName] = useState('');
  const [email, setEmail] = useState('');
  const [instagramId, setInstagramId] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [country, setCountry] = useState('India');
  const [deliveryName, setDeliveryName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [pincodeHint, setPincodeHint] = useState<string | null>(null);
  const [pincodeSuggestion, setPincodeSuggestion] = useState<{ city?: string; state?: string } | null>(null);
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [items, setItems] = useState<OrderRequestItem[]>([
    buildItemForArtwork(initialArtwork, initialVariantId),
  ]);
  const [customizationNotes, setCustomizationNotes] = useState('');
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState('');
  const countryCfg = useMemo(() => getCountryConfig(country), [country]);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapCoordinates, setMapCoordinates] = useState<{ lat: number; lng: number } | null>(null);
  const [customAnswers, setCustomAnswers] = useState<Record<string, string>>({});
  const [consentGiven, setConsentGiven] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const activeCustomFields = useMemo(
    () =>
      [...customFormFields]
        .filter((f) => f.active && !f.isCore)
        .sort((a, b) => a.order - b.order),
    [customFormFields]
  );

  const coreFieldMap = useMemo(() => {
    const map = new Map<string, CustomFormField>();
    for (const f of customFormFields) {
      if (f.key) map.set(f.key, f);
    }
    return map;
  }, [customFormFields]);

  const coreLabel = (key: string, fallback: string) => coreFieldMap.get(key)?.label || fallback;
  const coreRequired = (key: string, fallback: boolean) =>
    coreFieldMap.has(key) ? Boolean(coreFieldMap.get(key)?.required) : fallback;
  const coreVisible = (key: string) =>
    coreFieldMap.has(key) ? Boolean(coreFieldMap.get(key)?.active) : true;

  const prefilledUserRef = useRef(false);
  const prefilledProfileRef = useRef(false);

  useEffect(() => {
    if (user && !prefilledUserRef.current) {
      if (user.displayName) {
        setCustomerName((prev) => prev || user.displayName || '');
        setDeliveryName((prev) => prev || user.displayName || '');
      }
      if (user.email) setEmail(user.email);
      prefilledUserRef.current = true;
    }
    if (profile && !prefilledProfileRef.current) {
      if (profile.displayName) setCustomerName((prev) => prev || profile.displayName);
      if (profile.whatsappNumber) {
        setWhatsappNumber((prev) => prev || profile.whatsappNumber || '');
        setDeliveryPhone((prev) => prev || profile.whatsappNumber || '');
      }
      if (profile.instagramId) setInstagramId((prev) => prev || profile.instagramId || '');
      if (profile.defaultAddress?.deliveryAddress) {
        setDeliveryAddress((prev) => prev || profile.defaultAddress?.deliveryAddress || '');
      }
      if (profile.defaultAddress?.pincode) {
        setPincode((prev) => prev || profile.defaultAddress?.pincode || '');
      }
      if (profile.defaultAddress?.city) setCity((prev) => prev || profile.defaultAddress?.city || '');
      if (profile.defaultAddress?.state) setStateName((prev) => prev || profile.defaultAddress?.state || '');
      prefilledProfileRef.current = true;
    }
  }, [user, profile]);

  const handlePincodeChange = (val: string) => {
    if (countryCfg.postalRule === 'in_pin') {
      const digits = val.replace(/\D/g, '').slice(0, 6);
      setPincode(digits);
      if (digits.length === 6) {
        const suggestion = suggestLocationFromPincode(digits);
        if (suggestion) {
          setPincodeSuggestion(suggestion);
          setPincodeHint(
            `Suggested: ${[suggestion.city, suggestion.state].filter(Boolean).join(', ')}`
          );
        } else {
          setPincodeSuggestion(null);
          setPincodeHint('Valid 6-digit Indian PIN code');
        }
      } else {
        setPincodeSuggestion(null);
        setPincodeHint(null);
      }
    } else {
      setPincode(val.slice(0, 16));
      setPincodeSuggestion(null);
      setPincodeHint(null);
    }
  };

  const updateItemArtwork = (idx: number, artworkId: string) => {
    const art = liveArtworks.find((a) => a.id === artworkId);
    setItems((prev) => prev.map((it, i) => (i === idx ? buildItemForArtwork(art) : it)));
  };

  const updateItemVariant = (idx: number, variantId: string) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const art = liveArtworks.find((a) => a.id === it.artworkId);
        if (!art) return it;
        return buildItemForArtwork(art, variantId);
      })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          type: requestType,
          enquiryMode,
          customerName,
          email: user?.email || email,
          instagramId,
          whatsappNumber,
          country,
          deliveryName: enquiryMode === 'full' ? deliveryName : customerName,
          deliveryAddress: enquiryMode === 'full' ? deliveryAddress : '',
          pincode: enquiryMode === 'full' ? pincode : '',
          city: enquiryMode === 'full' ? city : '',
          state: enquiryMode === 'full' ? stateName : '',
          deliveryPhone: enquiryMode === 'full' ? deliveryPhone || whatsappNumber : whatsappNumber,
          mapCoordinates: enquiryMode === 'full' ? mapCoordinates : null,
          items,
          customizationNotes,
          expectedDeliveryDate,
          customAnswers,
          referenceImageUrl: null,
          consentGiven,
        }),
      });
      const json = (await res.json()) as {
        id?: string;
        error?: string;
        persistedToFirestore?: boolean;
      };
      if (!res.ok) {
        setError(json.error || 'Please review all required fields.');
      } else {
        const enquiryId = json.id || `enq_${Date.now()}`;
        if (user?.uid && !json.persistedToFirestore) {
          try {
            await saveEnquiryDirectToFirestore({
              id: enquiryId,
              type: requestType,
              userId: user.uid,
              customerName,
              instagramId,
              whatsappNumber,
              email: user.email || email,
              deliveryName,
              deliveryAddress,
              pincode,
              city,
              state: stateName,
              deliveryPhone,
              mapCoordinates,
              items,
              customizationNotes,
              expectedDeliveryDate,
              customAnswers,
              referenceImageUrl: null,
              consentGiven: true,
              status: 'new',
              createdAt: new Date().toISOString(),
            });
            await updateClientUserProfileInFirestore(user.uid, {
              displayName: customerName,
              whatsappNumber,
              instagramId,
              defaultAddress: {
                deliveryAddress,
                pincode,
                city,
                state: stateName,
              },
            });
          } catch {}
        }
        trackEvent('form_submit', { form_type: requestType, item_count: items.length });
        setSubmittedId(enquiryId);
      }
    } catch {
      setError('Network error while submitting request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedId) {
    return (
      <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/5 p-8 sm:p-10 space-y-4 shadow-sm">
        <span className="inline-flex items-center rounded-full border border-emerald-600/30 bg-emerald-500/15 px-3 py-1 font-ui text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700">
          Submitted ✓ · Reference {submittedId}
        </span>
        <h2 className="font-display text-3xl text-[var(--rca-ink)]">
          Thank you, {customerName}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--rca-ink-secondary)]">
          Your request reference is <strong className="text-[var(--rca-ink)]">{submittedId}</strong>.
          Our studio will review dimensions, availability, and shipping crating details and reach out
          on WhatsApp ({whatsappNumber}) with your confirmed order and secure payment link.
        </p>
        <p className="text-xs font-ui uppercase tracking-[0.14em] text-[var(--rca-ink)]">
          Standard delivery timeline is 8-10 weeks. Shipping and packaging cost is extra.
        </p>
        <div className="pt-3 flex flex-wrap gap-4">
          <Link
            href="/collections/artworks"
            className="rca-btn-primary px-6 py-2.5 text-xs"
          >
            Continue Browsing
          </Link>
          <a
            href={`https://wa.me/918660693683?text=${encodeURIComponent(
              `Hello RCA, I just submitted an order request (${submittedId}) for ${items
                .map((i) => i.artworkName)
                .join(', ')}.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackEvent('whatsapp_click', { context: 'order_request_confirmation' })}
            className="border border-[var(--rca-border-strong)] bg-white px-6 py-2.5 font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink)]"
          >
            WhatsApp
          </a>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <SignInRequiredBanner actionLabel="submit an order or consultation request" />

      {/* Separate Quick Artwork Enquiry vs Custom / Full Order Request */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setEnquiryMode('quick');
              setRequestType('order_request');
            }}
            className={`min-h-[44px] px-4 py-2 text-xs font-ui uppercase tracking-[0.14em] border transition-colors ${
              enquiryMode === 'quick'
                ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
            }`}
          >
            Artwork enquiry
          </button>
          <button
            type="button"
            onClick={() => {
              setEnquiryMode('full');
              setRequestType('order_request');
            }}
            className={`min-h-[44px] px-4 py-2 text-xs font-ui uppercase tracking-[0.14em] border transition-colors ${
              enquiryMode === 'full' && requestType === 'order_request'
                ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
            }`}
          >
            Order request
          </button>
          <button
            type="button"
            onClick={() => {
              setEnquiryMode('full');
              setRequestType('consultation');
            }}
            className={`min-h-[44px] px-4 py-2 text-xs font-ui uppercase tracking-[0.14em] border transition-colors ${
              enquiryMode === 'full' && requestType === 'consultation'
                ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
            }`}
          >
            Custom artwork
          </button>
        </div>
        <div className="shrink-0">
          <GoogleSignInButton compact />
        </div>
      </div>

      {/* Your Details (renamed from Collector Details) */}
      <fieldset className="border border-[var(--rca-border)] bg-white p-6 space-y-5">
        <legend className="px-2 font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
          Your details
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="customerName" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              {verifiedName ? `${coreLabel('customerName', 'Verified Name')} (Locked)` : coreLabel('customerName', 'Your name')} *
            </label>
            <div className="relative">
              <input
                id="customerName"
                required
                value={verifiedName || customerName}
                readOnly={Boolean(verifiedName)}
                disabled={Boolean(verifiedName)}
                onChange={(e) => {
                  if (!verifiedName) setCustomerName(e.target.value);
                }}
                className={`w-full border px-3.5 py-2.5 text-sm ${
                  verifiedName
                    ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                    : 'border-[var(--rca-border-strong)]'
                }`}
              />
              {verifiedName && (
                <Lock
                  aria-label="Name locked to Google account"
                  className="h-4 w-4 absolute right-3 top-3 text-[var(--rca-ink-muted)]"
                />
              )}
            </div>
          </div>

          {coreVisible('instagramId') && (
            <div>
              <label htmlFor="instagramId" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
                {coreLabel('instagramId', 'Instagram ID')} (Optional)
              </label>
              <input
                id="instagramId"
                placeholder="@username (optional)"
                value={instagramId}
                onChange={(e) => setInstagramId(e.target.value)}
                className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="whatsappNumber" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              {enquiryMode === 'quick' ? 'WhatsApp number (or email)' : 'WhatsApp number (with country code) *'}
            </label>
            <input
              id="whatsappNumber"
              type="tel"
              required={enquiryMode === 'full'}
              placeholder="+91 98XXXXXXXX or +1 415..."
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="collectorEmail" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              {user?.email
                ? 'Verified Email (Locked to signed-in account)'
                : 'Email (Optional, for order receipt)'}
            </label>
            <div className="relative">
              <input
                id="collectorEmail"
                type="email"
                value={user?.email || email}
                readOnly={Boolean(user?.email)}
                disabled={Boolean(user?.email)}
                onChange={(e) => {
                  if (!user?.email) setEmail(e.target.value);
                }}
                className={`w-full border px-3.5 py-2.5 text-sm ${
                  user?.email
                    ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-9 opacity-80 cursor-not-allowed'
                    : 'border-[var(--rca-border-strong)]'
                }`}
              />
              {user?.email && (
                <Lock
                  aria-label="Email locked to Google account"
                  className="h-4 w-4 absolute right-3 top-3 text-[var(--rca-ink-muted)]"
                />
              )}
            </div>
          </div>
        </div>
      </fieldset>

      {/* International Delivery Details (shown on full order / consultation flow) */}
      {enquiryMode === 'full' && (
      <fieldset className="border border-[var(--rca-border)] bg-white p-6 space-y-5">
        <legend className="px-2 font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
          Delivery Address (Worldwide Shipping)
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="sm:col-span-2">
            <label htmlFor="country" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              Country *
            </label>
            <select
              id="country"
              required
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setPincodeHint(null);
                setPincodeSuggestion(null);
              }}
              className="w-full border border-[var(--rca-border-strong)] bg-white px-3.5 py-2.5 text-sm"
            >
              {COUNTRIES.map((c) => (
                <option key={c.code} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="deliveryName" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              Name on delivery address *
            </label>
            <input
              id="deliveryName"
              required
              value={deliveryName}
              onChange={(e) => setDeliveryName(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label htmlFor="deliveryPhone" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              Delivery phone (with country code) *
            </label>
            <input
              id="deliveryPhone"
              type="tel"
              required
              placeholder={`${countryCfg.dialCode} ...`}
              value={deliveryPhone}
              onChange={(e) => setDeliveryPhone(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="deliveryAddress" className="block text-xs font-ui uppercase tracking-[0.12em]">
                Full delivery address *
              </label>
              <button
                type="button"
                onClick={() => setShowMapPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3 py-1 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)]"
              >
                <MapPin className="h-3 w-3 text-[var(--rca-gold-text)]" />
                <span>{showMapPicker ? 'Hide Map Picker' : 'Pick Location on Map (Optional)'}</span>
              </button>
            </div>
            {showMapPicker && (
              <LocationMapPicker
                countryCode={countryCfg.code}
                hasExistingAddress={Boolean(deliveryAddress.trim())}
                onSelectLocation={(loc) => {
                  setDeliveryAddress(loc.address);
                  if (loc.pincode) handlePincodeChange(loc.pincode);
                  if (loc.city) setCity(loc.city);
                  if (loc.state) setStateName(loc.state);
                  setMapCoordinates({ lat: loc.lat, lng: loc.lng });
                }}
              />
            )}
            <textarea
              id="deliveryAddress"
              rows={3}
              required
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
            {mapCoordinates && (
              <p className="text-[11px] text-[var(--rca-success)]">
                Map pin attached: {mapCoordinates.lat.toFixed(5)}, {mapCoordinates.lng.toFixed(5)}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="pincode" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              {countryCfg.postalLabel} {countryCfg.postalRequired ? '*' : ''}
            </label>
            <input
              id="pincode"
              required={countryCfg.postalRequired}
              inputMode={countryCfg.postalRule === 'in_pin' ? 'numeric' : 'text'}
              value={pincode}
              onChange={(e) => handlePincodeChange(e.target.value)}
              placeholder={countryCfg.postalPlaceholder}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
            {pincodeHint && (
              <p className="mt-1 text-[11px] text-[var(--rca-gold-text)] flex flex-wrap items-center gap-2">
                <span>{pincodeHint}</span>
                {pincodeSuggestion && (
                  <button
                    type="button"
                    onClick={() => {
                      if (pincodeSuggestion.city) setCity(pincodeSuggestion.city);
                      if (pincodeSuggestion.state) setStateName(pincodeSuggestion.state);
                      setPincodeSuggestion(null);
                    }}
                    className="underline font-medium"
                  >
                    Apply
                  </button>
                )}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="city" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              City *
            </label>
            <input
              id="city"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="state" className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5">
              {countryCfg.regionLabel} {countryCfg.regionRequired ? '*' : '(Optional)'}
            </label>
            <input
              id="state"
              required={countryCfg.regionRequired}
              value={stateName}
              onChange={(e) => setStateName(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>
      </fieldset>
      )}

      {/* Multi-item Artwork Selection */}
      <fieldset className="border border-[var(--rca-border)] bg-white p-6 space-y-5">
        <legend className="px-2 font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
          Artwork Selection (Multiple Items Supported)
        </legend>

        <div className="space-y-4">
          {items.map((item, idx) => {
            const art = liveArtworks.find((a) => a.id === item.artworkId);
            const variants = art?.variants || [];

            return (
              <div
                key={`${item.artworkId}-${idx}`}
                className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end"
              >
                <div className="md:col-span-5">
                  <label
                    htmlFor={`artwork-${idx}`}
                    className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
                  >
                    Artwork name *
                  </label>
                  <select
                    id={`artwork-${idx}`}
                    value={item.artworkId}
                    onChange={(e) => updateItemArtwork(idx, e.target.value)}
                    className="w-full border border-[var(--rca-border-strong)] bg-white px-3 py-2.5 text-sm"
                  >
                    {liveArtworks.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-5">
                  <label
                    htmlFor={`variant-${idx}`}
                    className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
                  >
                    Size in inches *
                  </label>
                  {variants.length > 0 ? (
                    <select
                      id={`variant-${idx}`}
                      value={item.variantId}
                      onChange={(e) => updateItemVariant(idx, e.target.value)}
                      className="w-full border border-[var(--rca-border-strong)] bg-white px-3 py-2.5 text-sm"
                    >
                      {variants.map((v) => {
                        const master = v.sizeId ? sizeMap.get(v.sizeId) : undefined;
                        const label =
                          v.sizeInches ||
                          master?.dimensionsInches ||
                          `${v.name} (Inches TBD with studio)`;
                        return (
                          <option key={v.id} value={v.id}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <input
                      id={`variant-${idx}`}
                      value={item.sizeInches}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx ? { ...it, sizeInches: e.target.value } : it
                          )
                        )
                      }
                      placeholder="Custom dimensions in inches"
                      className="w-full border border-[var(--rca-border-strong)] bg-white px-3 py-2.5 text-sm"
                    />
                  )}
                </div>

                <div className="md:col-span-2 flex items-center gap-2">
                  <div className="flex-1">
                    <label
                      htmlFor={`qty-${idx}`}
                      className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
                    >
                      Qty
                    </label>
                    <input
                      id={`qty-${idx}`}
                      type="number"
                      min={1}
                      max={25}
                      value={item.quantity}
                      onChange={(e) =>
                        setItems((prev) =>
                          prev.map((it, i) =>
                            i === idx
                              ? { ...it, quantity: Math.max(1, Number(e.target.value) || 1) }
                              : it
                          )
                        )
                      }
                      className="w-full border border-[var(--rca-border-strong)] bg-white px-3 py-2.5 text-sm"
                    />
                  </div>
                  {items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove item"
                      className="mt-5 p-2.5 text-[#9E2A2B] hover:bg-white border border-transparent hover:border-[var(--rca-border)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setItems((prev) => [...prev, buildItemForArtwork(liveArtworks[0])])}
          className="inline-flex items-center gap-2 border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-ink)] hover:border-[var(--rca-ink)]"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Another Artwork</span>
        </button>
      </fieldset>

      {/* Customization & Upload */}
      <fieldset className="border border-[var(--rca-border)] bg-white p-6 space-y-5">
        <legend className="px-2 font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
          Customization &amp; Timeline
        </legend>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {coreVisible('customizationNotes') && (
            <div className="sm:col-span-2">
              <label
                htmlFor="customizationNotes"
                className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
              >
                {enquiryMode === 'quick' ? 'Question or notes (Optional)' : 'Customisation details (Optional)'}
              </label>
              <textarea
                id="customizationNotes"
                rows={3}
                value={customizationNotes}
                onChange={(e) => setCustomizationNotes(e.target.value)}
                placeholder="Optional — colour palette, framing preference, wall dimensions, or questions"
                className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {enquiryMode === 'full' && coreVisible('expectedDeliveryDate') && (
            <div>
              <label
                htmlFor="expectedDeliveryDate"
                className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
              >
                Desired date (Optional)
              </label>
              <input
                id="expectedDeliveryDate"
                value={expectedDeliveryDate}
                onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                placeholder="e.g. June 2027 (optional)"
                className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
              />
            </div>
          )}

          {/* Runtime Custom Fields configured in Admin */}
          {activeCustomFields.map((field) => (
            <div key={field.id} className={field.type === 'textarea' ? 'sm:col-span-2' : ''}>
              <label
                htmlFor={`cf-${field.id}`}
                className="block text-xs font-ui uppercase tracking-[0.12em] mb-1.5"
              >
                {field.label} {field.required ? '*' : ''}
              </label>
              {field.type === 'textarea' ? (
                <textarea
                  id={`cf-${field.id}`}
                  rows={2}
                  required={field.required}
                  placeholder={field.placeholder || ''}
                  value={customAnswers[field.label] || ''}
                  onChange={(e) =>
                    setCustomAnswers((prev) => ({ ...prev, [field.label]: e.target.value }))
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
                />
              ) : field.type === 'select' ? (
                <select
                  id={`cf-${field.id}`}
                  required={field.required}
                  value={customAnswers[field.label] || ''}
                  onChange={(e) =>
                    setCustomAnswers((prev) => ({ ...prev, [field.label]: e.target.value }))
                  }
                  className="w-full border border-[var(--rca-border-strong)] bg-white px-3.5 py-2.5 text-sm"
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
                  id={`cf-${field.id}`}
                  type={
                    field.type === 'number'
                      ? 'number'
                      : field.type === 'date'
                      ? 'date'
                      : field.type === 'time'
                      ? 'time'
                      : field.type === 'email'
                      ? 'email'
                      : field.type === 'tel'
                      ? 'tel'
                      : 'text'
                  }
                  required={field.required}
                  placeholder={field.placeholder || ''}
                  value={customAnswers[field.label] || ''}
                  onChange={(e) =>
                    setCustomAnswers((prev) => ({ ...prev, [field.label]: e.target.value }))
                  }
                  className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
                />
              )}
            </div>
          ))}
        </div>
      </fieldset>

      {/* Consent & Submit */}
      <div className="space-y-4">
        <label className="flex items-start gap-3 text-sm text-[var(--rca-ink-secondary)] cursor-pointer">
          <input
            type="checkbox"
            checked={consentGiven}
            onChange={(e) => setConsentGiven(e.target.checked)}
            className="mt-1 h-4 w-4 accent-[var(--rca-ink)]"
          />
          <span>
            I acknowledge that most artworks take <strong>~8–10 weeks</strong> to create (estimate, not a guaranteed delivery date), with <strong>70% advance</strong> to confirm, <strong>30% before dispatch</strong>, and packing &amp; shipping extra.
          </span>
        </label>

        {error && (
          <p role="alert" className="border border-[#9E2A2B] bg-[#9E2A2B]/10 px-4 py-3 text-xs text-[var(--rca-danger)]">
            {error}
          </p>
        )}

        <div className="space-y-2">
          <button
            type="submit"
            disabled={!isSignedIn || submitting}
            className="w-full sm:w-auto rca-btn-primary px-10 py-4 text-xs"
          >
            {!isSignedIn
              ? 'Sign In Above to Submit'
              : submitting
              ? 'Submitting...'
              : 'Submit request'}
          </button>
          <p className="text-xs text-[var(--rca-ink-muted)]">
            This sends your request to the studio. We&apos;ll confirm the quote and next steps.
          </p>
        </div>
      </div>
    </form>
  );
}
