'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Heart,
  LayoutDashboard,
  Lock,
  Package,
  Save,
  Sparkles,
  UserCog,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { ArtworkCard } from '@/components/catalogue/ArtworkCard';
import { ShimmerBlock } from '@/components/ui/Shimmer';
import {
  fetchUserDashboardFromFirestore,
  updateClientUserProfileInFirestore,
} from '@/lib/firebase/clientSync';
import type {
  ArtworkRecord,
  EnquiryRecord,
  OrderRecord,
  PaymentRecord,
  ThemeRecord,
  UserProfileRecord,
  WorkshopRegistrationRecord,
} from '@/types/rca';

type OrderWithPayments = OrderRecord & { payments?: PaymentRecord[] };

interface DashboardPayload {
  profile: UserProfileRecord | null;
  enquiries: EnquiryRecord[];
  workshopRegistrations: WorkshopRegistrationRecord[];
  orders: OrderWithPayments[];
  favoriteArtworks: ArtworkRecord[];
  firebaseAdmin?: boolean;
}

const ORDER_STAGES = [
  'Enquiry received',
  'Quote shared',
  'Advance verified',
  'Production',
  'Dispatch',
  'Delivery',
] as const;

function getOrderStageIndex(status: string, paidAmountInr: number): number {
  if (status === 'delivered') return 5;
  if (status === 'shipped') return 4;
  if (status === 'in_production') return 3;
  if (status === 'advance_paid' || status === 'paid') return 2;
  if (status === 'confirmed') return paidAmountInr > 0 ? 2 : 1;
  return 0;
}

const PAYMENT_STATUS_META: Record<string, { label: string; pill: string }> = {
  manual_review: {
    label: 'Payment submitted for verification',
    pill: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  paid: {
    label: 'Verified & Paid',
    pill: 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]',
  },
  failed: {
    label: 'Rejected / Mismatch',
    pill: 'border-red-500/40 bg-red-500/10 text-[var(--rca-danger)]',
  },
  pending: {
    label: 'Awaiting Payment',
    pill: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  },
  created: {
    label: 'Payment Link Created',
    pill: 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)]',
  },
  expired: {
    label: 'Expired',
    pill: 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)]',
  },
};

function mergeOrdersWithPayments(
  primary: OrderWithPayments[],
  secondary: OrderWithPayments[]
): OrderWithPayments[] {
  const base = primary.length > 0 ? primary : secondary;
  const otherMap = new Map((primary.length > 0 ? secondary : primary).map((o) => [o.id, o]));
  return base.map((ord) => {
    const payMap = new Map<string, PaymentRecord>();
    for (const p of otherMap.get(ord.id)?.payments || []) payMap.set(p.id, p);
    for (const p of ord.payments || []) payMap.set(p.id, p);
    return {
      ...ord,
      payments: Array.from(payMap.values()).sort((a, b) =>
        (b.createdAt || '').localeCompare(a.createdAt || '')
      ),
    };
  });
}

type DashboardTab = 'overview' | 'enquiries' | 'workshops' | 'orders' | 'favorites' | 'profile';

const STATUS_PILL: Record<string, string> = {
  new: 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  in_review: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  contacted: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  confirmed: 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]',
  converted_to_order: 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]',
  paid: 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]',
  delivered: 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]',
  advance_paid: 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300',
  cancelled: 'border-red-500/40 bg-red-500/10 text-[var(--rca-danger)]',
  archived: 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)]',
};

export function UserDashboardClient({
  allArtworks,
  themesMap,
}: {
  allArtworks: ArtworkRecord[];
  themesMap: Record<string, ThemeRecord>;
}) {
  const { user, favorites, loading, getAuthHeaders, previewStaffEmail, refreshProfile } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [payload, setPayload] = useState<DashboardPayload | null>(null);
  const [fetching, setFetching] = useState(false);

  // Profile fields (shown in Profile tab only — never permanently blocking main view)
  const [displayName, setDisplayName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [instagramId, setInstagramId] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const isSignedIn = Boolean(user || previewStaffEmail);

  const loadDashboard = useCallback(async () => {
    setFetching(true);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/user/dashboard', { headers, cache: 'no-store' });
      const apiRes = res.ok ? ((await res.json()) as DashboardPayload) : null;

      // Only fall back to client Firestore reads if Admin SDK is unavailable on the server
      const directFs =
        user?.uid && (!apiRes || apiRes.firebaseAdmin === false)
          ? await fetchUserDashboardFromFirestore(user.uid).catch(() => null)
          : null;

      const mergedProfile = directFs?.profile || apiRes?.profile || null;
      const mergedEnquiries =
        directFs && directFs.enquiries.length > 0
          ? directFs.enquiries
          : apiRes?.enquiries || [];
      const mergedWorkshops =
        directFs && directFs.workshopRegistrations.length > 0
          ? directFs.workshopRegistrations
          : apiRes?.workshopRegistrations || [];
      const mergedOrders = directFs
        ? mergeOrdersWithPayments(directFs.orders || [], apiRes?.orders || [])
        : apiRes?.orders || [];
      const favIds = new Set(mergedProfile?.favorites || favorites);
      const favArtworks = allArtworks.filter((a) => favIds.has(a.id));

      setPayload({
        profile: mergedProfile,
        enquiries: mergedEnquiries,
        workshopRegistrations: mergedWorkshops,
        orders: mergedOrders,
        favoriteArtworks: favArtworks,
      });

      if (mergedProfile) {
        setDisplayName(mergedProfile.displayName || user?.displayName || '');
        setWhatsappNumber(mergedProfile.whatsappNumber || '');
        setInstagramId(mergedProfile.instagramId || '');
        setDeliveryAddress(mergedProfile.defaultAddress?.deliveryAddress || '');
        setPincode(mergedProfile.defaultAddress?.pincode || '');
        setCity(mergedProfile.defaultAddress?.city || '');
        setStateName(mergedProfile.defaultAddress?.state || '');
      }
    } finally {
      setFetching(false);
    }
  }, [getAuthHeaders, user, allArtworks]);

  useEffect(() => {
    if (isSignedIn) {
      loadDashboard();
    }
  }, [isSignedIn, loadDashboard]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const defaultAddress = { deliveryAddress, pincode, city, state: stateName };
      if (user?.uid) {
        await updateClientUserProfileInFirestore(user.uid, {
          displayName,
          whatsappNumber,
          instagramId,
          defaultAddress,
        });
      }
      const headers = await getAuthHeaders();
      const res = await fetch('/api/user/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify({
          displayName,
          whatsappNumber,
          instagramId,
          defaultAddress,
        }),
      });
      if (!res.ok) {
        throw new Error('Could not save profile changes.');
      }
      setSavedMsg('Profile updated successfully.');
      await refreshProfile();
      await loadDashboard();
    } catch (err) {
      setSavedMsg(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const localFavArtworks = allArtworks.filter((a) => favorites.includes(a.id));
  const displayFavorites =
    localFavArtworks.length > 0 || favorites.length === 0
      ? localFavArtworks
      : payload?.favoriteArtworks || [];

  if (loading) {
    return (
      <div className="rca-container py-16 space-y-6">
        <ShimmerBlock className="h-12 w-72" />
        <ShimmerBlock className="h-64 w-full" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="py-20 bg-[var(--rca-canvas-warm)]">
        <div className="rca-container max-w-lg border border-[var(--rca-border)] bg-[var(--rca-card)] p-8 sm:p-10 space-y-5 shadow-xs">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            Collector Account
          </p>
          <h1 className="font-display text-4xl text-[var(--rca-ink)]">
            Sign in to View Your Dashboard
          </h1>
          <p className="text-sm text-[var(--rca-ink-secondary)] leading-relaxed">
            Access your saved favourite artworks, track catalogue enquiries, view workshop
            registrations, manage orders, and update your delivery profile.
          </p>
          <GoogleSignInButton />

          {localFavArtworks.length > 0 && (
            <div className="border-t border-[var(--rca-border)] pt-5">
              <p className="font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mb-3">
                Saved Favourites on This Device ({localFavArtworks.length})
              </p>
              <div className="grid grid-cols-2 gap-3">
                {localFavArtworks.slice(0, 4).map((a) => (
                  <Link key={a.id} href={`/artworks/${a.slug}`} className="text-xs underline">
                    {a.name}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const userName = displayName || user?.displayName || 'Collector';
  const userEmail = payload?.profile?.email || user?.email || previewStaffEmail || '';
  const initials = userName
    .split(/\s+/)
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const tabs: { id: DashboardTab; label: string; count?: number; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
    {
      id: 'enquiries',
      label: 'Catalogue Enquiries',
      count: payload?.enquiries.length || 0,
      icon: <Sparkles className="h-3.5 w-3.5" />,
    },
    {
      id: 'workshops',
      label: 'Workshops',
      count: payload?.workshopRegistrations.length || 0,
      icon: <Calendar className="h-3.5 w-3.5" />,
    },
    {
      id: 'orders',
      label: 'Orders',
      count: payload?.orders.length || 0,
      icon: <Package className="h-3.5 w-3.5" />,
    },
    {
      id: 'favorites',
      label: 'Favourites',
      count: displayFavorites.length,
      icon: <Heart className="h-3.5 w-3.5" />,
    },
    { id: 'profile', label: 'Profile Settings', icon: <UserCog className="h-3.5 w-3.5" /> },
  ];

  return (
    <div className="py-10 md:py-16 bg-[var(--rca-canvas-warm)] min-h-[75vh]">
      <div className="rca-container space-y-8">
        {/* Clean Collector Header */}
        <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={user.photoURL}
                alt={userName}
                className="h-14 w-14 rounded-full object-cover border border-[var(--rca-gold)]/60 shrink-0"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-[var(--rca-gold-tint)] border border-[var(--rca-gold)]/50 flex items-center justify-center font-display text-2xl text-[var(--rca-gold-text)] shrink-0">
                {initials || 'C'}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-ui text-[10px] uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
                My Collector Dashboard
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-[var(--rca-ink)] truncate">
                {userName}
              </h1>
              <p className="text-xs text-[var(--rca-ink-muted)] truncate">{userEmail}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link href="/contact" className="rca-btn-secondary px-4 py-2.5 text-xs">
              Contact Us
            </Link>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="rca-btn-secondary px-4 py-2.5 text-xs"
            >
              <UserCog className="h-3.5 w-3.5" />
              <span>Edit Profile</span>
            </button>
            <Link href="/order-request" className="rca-btn-primary px-5 py-2.5 text-xs">
              New Catalogue Enquiry
            </Link>
          </div>
        </div>

        {/* 4 Summary KPI Tiles */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <button
            type="button"
            onClick={() => setActiveTab('enquiries')}
            className="text-left rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md transition-all"
          >
            <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>Catalogue Enquiries</span>
            </p>
            <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
              {payload?.enquiries.length || 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('workshops')}
            className="text-left rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md transition-all"
          >
            <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-[var(--rca-gold-text)]" />
              <span>Workshop Bookings</span>
            </p>
            <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
              {payload?.workshopRegistrations.length || 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('orders')}
            className="text-left rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md transition-all"
          >
            <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] inline-flex items-center gap-1.5">
              <Package className="h-3.5 w-3.5 text-[var(--rca-success)]" />
              <span>Confirmed Orders</span>
            </p>
            <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
              {payload?.orders.length || 0}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('favorites')}
            className="text-left rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs hover:border-[var(--rca-gold)] hover:shadow-md transition-all"
          >
            <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] inline-flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-[var(--rca-danger)]" />
              <span>Saved Favourites</span>
            </p>
            <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
              {displayFavorites.length}
            </p>
          </button>
        </div>

        {/* Systematic Tab Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rca-border)] pb-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(t.id);
                    setStatusFilter('all');
                  }}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 font-ui text-[11px] uppercase tracking-[0.14em] border transition-all ${
                    active
                      ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium shadow-xs'
                      : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.count !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                        active
                          ? 'bg-white/20 text-current'
                          : 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)]'
                      }`}
                    >
                      {t.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {(activeTab === 'enquiries' || activeTab === 'workshops' || activeTab === 'orders') && (
            <select
              aria-label="Filter items by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
            >
              <option value="all">All Statuses</option>
              <option value="new">New</option>
              <option value="in_review">In Review</option>
              <option value="contacted">Contacted</option>
              <option value="confirmed">Confirmed</option>
              <option value="advance_paid">Advance Paid</option>
              <option value="paid">Paid</option>
              <option value="delivered">Delivered</option>
              <option value="converted_to_order">Converted to Order</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}
        </div>

        {/* TAB: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
                  <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                    Recent Catalogue Enquiries
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('enquiries')}
                    className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] underline"
                  >
                    View All
                  </button>
                </div>
                {fetching ? (
                  <ShimmerBlock className="h-24 w-full" />
                ) : !payload?.enquiries.length ? (
                  <div className="py-4 text-xs text-[var(--rca-ink-muted)] space-y-2">
                    <p>No artwork or bespoke enquiries submitted yet.</p>
                    <Link href="/collections/artworks" className="inline-block underline text-[var(--rca-ink)]">
                      Explore Catalogue →
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--rca-border)]">
                    {payload.enquiries.slice(0, 3).map((enq) => (
                      <div key={enq.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-sm text-[var(--rca-ink)]">
                            {enq.items.map((i) => `${i.artworkName} (${i.sizeInches})`).join(', ')}
                          </p>
                          <p className="text-[var(--rca-ink-muted)]">
                            {enq.createdAt.slice(0, 10)} · {enq.type.replace(/_/g, ' ')}
                          </p>
                        </div>
                        <span
                          className={`self-start sm:self-center border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                            STATUS_PILL[enq.status] || STATUS_PILL.archived
                          }`}
                        >
                          {enq.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
                  <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                    Workshop Registrations
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('workshops')}
                    className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] underline"
                  >
                    View All
                  </button>
                </div>
                {!payload?.workshopRegistrations.length ? (
                  <div className="py-4 text-xs text-[var(--rca-ink-muted)] space-y-2">
                    <p>No workshop registrations yet.</p>
                    <Link href="/workshops" className="inline-block underline text-[var(--rca-ink)]">
                      Browse Upcoming Workshops →
                    </Link>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--rca-border)]">
                    {payload.workshopRegistrations.slice(0, 3).map((reg) => (
                      <div key={reg.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-medium text-sm text-[var(--rca-ink)]">{reg.eventTitle}</p>
                          <p className="text-[var(--rca-ink-muted)]">
                            {reg.workshopType} · {reg.city} · {reg.eventDate}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 self-start sm:self-center">
                          <span
                            className={`border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                              STATUS_PILL[reg.status] || STATUS_PILL.new
                            }`}
                          >
                            {reg.status}
                          </span>
                          {reg.linkedOrderRef && (
                            <Link
                              href={`/pay/${reg.linkedOrderRef}`}
                              className="border border-[var(--rca-gold)] px-2.5 py-0.5 font-ui text-[10px] uppercase text-[var(--rca-gold-text)]"
                            >
                              Pay {reg.linkedOrderRef} →
                            </Link>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
                  <h2 className="font-display text-2xl text-[var(--rca-ink)]">Confirmed Orders</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] underline"
                  >
                    View All
                  </button>
                </div>
                {!payload?.orders.length ? (
                  <p className="text-xs text-[var(--rca-ink-muted)] py-3">
                    No confirmed orders yet. Once your enquiry is approved, your order and payment portal appear here.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {payload.orders.slice(0, 3).map((ord) => (
                      <div key={ord.id} className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-display text-xl text-[var(--rca-ink)]">{ord.orderRef}</span>
                          <span
                            className={`border px-2 py-0.5 font-ui text-[10px] uppercase ${
                              STATUS_PILL[ord.status] || STATUS_PILL.confirmed
                            }`}
                          >
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-[var(--rca-ink-secondary)]">
                          Total ₹{ord.totalInr.toLocaleString('en-IN')} · Due ₹{ord.outstandingInr.toLocaleString('en-IN')}
                        </p>
                        {(ord.payments || []).length > 0 && (
                          <div className="border-t border-[var(--rca-border)] pt-2 space-y-1.5">
                            {(ord.payments || []).slice(0, 2).map((p) => {
                              const meta = PAYMENT_STATUS_META[p.status] || {
                                label: p.status.replace(/_/g, ' '),
                                pill: STATUS_PILL.archived,
                              };
                              return (
                                <div key={p.id} className="flex flex-col gap-0.5 text-[11px]">
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium text-[var(--rca-ink)]">
                                      ₹{p.amountInr.toLocaleString('en-IN')} ·{' '}
                                      {p.method === 'manual_upi' ? 'QR / UPI' : p.method.replace(/_/g, ' ')}
                                    </span>
                                    <span className={`border px-2 py-0.5 font-ui text-[9px] uppercase ${meta.pill}`}>
                                      {meta.label}
                                    </span>
                                  </div>
                                  {p.utrNumber && (
                                    <span className="text-[10px] text-[var(--rca-ink-muted)]">
                                      UTR: {p.utrNumber}
                                      {p.transactionTime ? ` · ${p.transactionTime.replace('T', ' ')}` : ''}
                                    </span>
                                  )}
                                  {(p.verificationNote || p.rejectedReason) && (
                                    <span className="text-[10px] text-[var(--rca-ink-muted)]">
                                      {p.rejectedReason ? `Reason: ${p.rejectedReason}` : p.verificationNote}
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                        <Link href={`/pay/${ord.orderRef}`} className="rca-btn-primary w-full py-2 text-[10px]">
                          Open Payment Portal
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Compact Profile Summary Card (not an open edit form) */}
              <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl text-[var(--rca-ink)]">Saved Contact &amp; Address</h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('profile')}
                    className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)] underline"
                  >
                    Edit
                  </button>
                </div>
                <div className="space-y-1 text-[var(--rca-ink-secondary)]">
                  <p>WhatsApp: {whatsappNumber || 'Not added yet'}</p>
                  <p>Instagram: {instagramId || 'Not added yet'}</p>
                  <p>
                    Address:{' '}
                    {deliveryAddress
                      ? `${deliveryAddress}, ${city} ${pincode}`.trim()
                      : 'Not saved yet'}
                  </p>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB: CATALOGUE ENQUIRIES */}
        {activeTab === 'enquiries' && (
          <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                My Catalogue Enquiries ({payload?.enquiries.length || 0})
              </h2>
              <Link href="/order-request" className="rca-btn-primary rounded-full px-4 py-2 text-[10px]">
                New Enquiry
              </Link>
            </div>
            {!payload?.enquiries.length ? (
              <p className="text-xs text-[var(--rca-ink-muted)] py-6 text-center">
                You have not submitted any catalogue enquiries yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--rca-border)]">
                {payload.enquiries
                  .filter((enq) => statusFilter === 'all' || enq.status === statusFilter)
                  .map((enq) => (
                  <div key={enq.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <p className="font-medium text-base text-[var(--rca-ink)]">
                        {enq.items.map((i) => `${i.artworkName} (${i.sizeInches}) × ${i.quantity}`).join(' | ')}
                      </p>
                      <p className="text-[var(--rca-ink-secondary)]">
                        Type: {enq.type.replace(/_/g, ' ')} · Submitted {enq.createdAt.slice(0, 10)}
                      </p>
                      {enq.customizationNotes && enq.customizationNotes !== 'N/A' && (
                        <p className="text-[var(--rca-ink-muted)]">Notes: {enq.customizationNotes}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`border px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.12em] ${
                          STATUS_PILL[enq.status] || STATUS_PILL.archived
                        }`}
                      >
                        {enq.status.replace(/_/g, ' ')}
                      </span>
                      {enq.linkedOrderRef && (
                        <Link
                          href={`/pay/${enq.linkedOrderRef}`}
                          className="border border-[var(--rca-gold)] px-3 py-1 font-ui uppercase text-[10px] tracking-[0.12em] text-[var(--rca-gold-text)]"
                        >
                          Order {enq.linkedOrderRef} →
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB: WORKSHOP REGISTRATIONS */}
        {activeTab === 'workshops' && (
          <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--rca-border)] pb-3">
              <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                My Workshop Registrations ({payload?.workshopRegistrations.length || 0})
              </h2>
              <Link href="/workshops" className="rca-btn-primary rounded-full px-4 py-2 text-[10px]">
                Explore Workshops
              </Link>
            </div>
            {!payload?.workshopRegistrations.length ? (
              <p className="text-xs text-[var(--rca-ink-muted)] py-6 text-center">
                No workshop registrations yet. Visit the Workshops page to reserve a seat or enquire for a private session.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--rca-border)] font-ui uppercase tracking-[0.12em] text-[10px] text-[var(--rca-ink-muted)]">
                      <th className="py-2.5 pr-4">Workshop</th>
                      <th className="py-2.5 pr-4">Format</th>
                      <th className="py-2.5 pr-4">City / Date</th>
                      <th className="py-2.5 pr-4">Submitted</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5">Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rca-border)]">
                    {payload.workshopRegistrations
                      .filter((reg) => statusFilter === 'all' || reg.status === statusFilter)
                      .map((reg) => (
                      <tr key={reg.id}>
                        <td className="py-3 pr-4 font-medium text-[var(--rca-ink)]">{reg.eventTitle}</td>
                        <td className="py-3 pr-4 uppercase text-[var(--rca-ink-secondary)]">{reg.workshopType}</td>
                        <td className="py-3 pr-4 text-[var(--rca-ink-secondary)]">
                          {reg.city} · {reg.eventDate}
                        </td>
                        <td className="py-3 pr-4 text-[var(--rca-ink-muted)]">{reg.createdAt.slice(0, 10)}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                              STATUS_PILL[reg.status] || STATUS_PILL.new
                            }`}
                          >
                            {reg.status}
                          </span>
                        </td>
                        <td className="py-3">
                          {reg.linkedOrderRef ? (
                            <Link
                              href={`/pay/${reg.linkedOrderRef}`}
                              className="rca-btn-primary px-3 py-1 text-[10px]"
                            >
                              Pay {reg.linkedOrderRef}
                            </Link>
                          ) : (
                            <span className="text-[var(--rca-ink-muted)]">Awaiting confirmation</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB: CONFIRMED ORDERS */}
        {activeTab === 'orders' && (
          <section className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
            <h2 className="font-display text-2xl text-[var(--rca-ink)] border-b border-[var(--rca-border)] pb-3">
              My Confirmed Orders ({payload?.orders.length || 0})
            </h2>
            {!payload?.orders.length ? (
              <p className="text-xs text-[var(--rca-ink-muted)] py-6 text-center">
                No confirmed orders yet.
              </p>
            ) : (
              <div className="divide-y divide-[var(--rca-border)]">
                {payload.orders
                  .filter((ord) => statusFilter === 'all' || ord.status === statusFilter)
                  .map((ord) => (
                  <div key={ord.id} className="py-5 space-y-3 text-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <p className="font-display text-2xl text-[var(--rca-ink)]">{ord.orderRef}</p>
                          <span
                            className={`border px-2.5 py-0.5 font-ui text-[10px] uppercase ${
                              STATUS_PILL[ord.status] || STATUS_PILL.confirmed
                            }`}
                          >
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <p className="text-[var(--rca-ink-secondary)]">
                          Total: ₹{ord.totalInr.toLocaleString('en-IN')} · Paid: ₹
                          {ord.paidAmountInr.toLocaleString('en-IN')} · Balance Due: ₹
                          {ord.outstandingInr.toLocaleString('en-IN')}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 shrink-0">
                        <Link
                          href={`/pay/${ord.orderRef}`}
                          className="rca-btn-primary px-5 py-2.5 text-[11px]"
                        >
                          Open Payment Portal
                        </Link>
                        <Link
                          href="/contact"
                          className="rca-btn-secondary px-4 py-2.5 text-[11px]"
                        >
                          Contact Us
                        </Link>
                      </div>
                    </div>

                    {ord.status !== 'cancelled' && ord.status !== 'refunded' && (
                      <ol aria-label="Order progress" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
                        {ORDER_STAGES.map((stage, idx) => {
                          const done = idx <= getOrderStageIndex(ord.status, ord.paidAmountInr);
                          return (
                            <li
                              key={stage}
                              className={`rounded-lg border px-2.5 py-1.5 text-[10px] font-ui ${
                                done
                                  ? 'border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] font-semibold'
                                  : 'border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] text-[var(--rca-ink-muted)]'
                              }`}
                            >
                              {idx + 1}. {stage}
                            </li>
                          );
                        })}
                      </ol>
                    )}

                    {(ord.payments || []).length > 0 && (
                      <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-2.5">
                        <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          QR / Online Payment Submissions &amp; Verification Status ({ord.payments?.length || 0})
                        </p>
                        <div className="divide-y divide-[var(--rca-border)]">
                          {(ord.payments || []).map((p) => {
                            const meta = PAYMENT_STATUS_META[p.status] || {
                              label: p.status.replace(/_/g, ' '),
                              pill: STATUS_PILL.archived,
                            };
                            return (
                              <div
                                key={p.id}
                                className="py-2.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                              >
                                <div className="space-y-0.5">
                                  <p className="font-medium text-[var(--rca-ink)]">
                                    ₹{p.amountInr.toLocaleString('en-IN')} ({p.purpose}) ·{' '}
                                    {p.method === 'manual_upi'
                                      ? 'Studio UPI QR Submission'
                                      : p.method.replace(/_/g, ' ')}
                                  </p>
                                  <p className="text-[11px] text-[var(--rca-ink-muted)]">
                                    {p.utrNumber
                                      ? `UTR / Ref: ${p.utrNumber}`
                                      : p.razorpayPaymentId
                                      ? `Razorpay Ref: ${p.razorpayPaymentId}`
                                      : `Submitted ${p.createdAt.slice(0, 10)}`}
                                    {p.transactionTime ? ` · Paid @ ${p.transactionTime.replace('T', ' ')}` : ''}
                                    {p.payerUpiId ? ` · From ${p.payerUpiId}` : ''}
                                  </p>
                                  {(p.verificationNote || p.rejectedReason) && (
                                    <p className="text-[11px] text-[var(--rca-ink-secondary)]">
                                      {p.rejectedReason
                                        ? `Studio Note: ${p.rejectedReason}`
                                        : `Studio Note: ${p.verificationNote}`}
                                    </p>
                                  )}
                                </div>
                                <span
                                  className={`self-start sm:self-center border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${meta.pill}`}
                                >
                                  {meta.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB: FAVOURITES */}
        {activeTab === 'favorites' && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl text-[var(--rca-ink)]">
                Saved Favourite Artworks ({displayFavorites.length})
              </h2>
              <Link
                href="/collections/artworks"
                className="font-ui text-xs uppercase tracking-[0.16em] underline"
              >
                Browse More Works
              </Link>
            </div>
            {displayFavorites.length === 0 ? (
              <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-10 text-center text-sm text-[var(--rca-ink-muted)]">
                Tap the heart icon on any artwork to save it to your shortlist.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                {displayFavorites.map((art) => (
                  <ArtworkCard key={art.id} artwork={art} theme={themesMap[art.themeId]} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* TAB: PROFILE SETTINGS (only shown when explicitly opened!) */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfile}
            className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6 max-w-3xl"
          >
            <div className="border-b border-[var(--rca-border)] pb-4">
              <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                Account &amp; Delivery Preferences
              </p>
              <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                Profile Settings
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1.5">
                  Verified Email (Locked)
                </label>
                <div className="relative">
                  <input
                    value={userEmail}
                    readOnly
                    disabled
                    className="w-full border border-[var(--rca-border)] bg-[var(--rca-surface-muted)] px-3 py-2.5 pr-8 opacity-80 cursor-not-allowed"
                  />
                  <Lock className="h-3.5 w-3.5 absolute right-2.5 top-3 text-[var(--rca-ink-muted)]" />
                </div>
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1.5">
                  {user?.displayName ? 'Verified Name (Locked)' : 'Full Name'}
                </label>
                <div className="relative">
                  <input
                    value={user?.displayName || displayName}
                    readOnly={Boolean(user?.displayName)}
                    disabled={Boolean(user?.displayName)}
                    onChange={(e) => {
                      if (!user?.displayName) setDisplayName(e.target.value);
                    }}
                    className={`w-full border px-3 py-2.5 ${
                      user?.displayName
                        ? 'border-[var(--rca-border)] bg-[var(--rca-surface-muted)] pr-8 opacity-80 cursor-not-allowed'
                        : 'border-[var(--rca-border-strong)] bg-[var(--rca-canvas)]'
                    }`}
                  />
                  {user?.displayName && (
                    <Lock className="h-3.5 w-3.5 absolute right-2.5 top-3 text-[var(--rca-ink-muted)]" />
                  )}
                </div>
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1.5">
                  WhatsApp Number
                </label>
                <input
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+91 98XXXXXXXX"
                  className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                />
              </div>

              <div>
                <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1.5">
                  Instagram Handle
                </label>
                <input
                  value={instagramId}
                  onChange={(e) => setInstagramId(e.target.value)}
                  placeholder="@handle"
                  className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1.5">
                  Default Delivery Address
                </label>
                <textarea
                  rows={2}
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House / flat, street, landmark..."
                  className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1">
                    Pincode
                  </label>
                  <input
                    placeholder="6-digit pincode"
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1">
                    City
                  </label>
                  <input
                    placeholder="City"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="block font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-secondary)] mb-1">
                    State
                  </label>
                  <input
                    placeholder="State"
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] px-3 py-2.5"
                  />
                </div>
              </div>
            </div>

            {savedMsg && (
              <p className="text-xs text-[var(--rca-success)] border border-[var(--rca-success)]/30 bg-emerald-500/10 px-3 py-2">
                {savedMsg}
              </p>
            )}

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving}
                className="rca-btn-primary px-6 py-3 text-xs"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Profile'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className="rca-btn-secondary px-5 py-3 text-xs"
              >
                Back to Overview
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
