'use client';

import React from 'react';
import { Calendar, Inbox, IndianRupee, Layers, Mail, Users, Wallet } from 'lucide-react';
import type {
  AdminDashboardCounts,
  ArtworkRecord,
  ContactMessageRecord,
  EnquiryRecord,
  OrderRecord,
  UserProfileRecord,
  WorkshopRegistrationRecord,
} from '@/types/rca';

interface AdminAnalyticsProps {
  orders: OrderRecord[];
  enquiries: EnquiryRecord[];
  workshopRegistrations: WorkshopRegistrationRecord[];
  contactMessages: ContactMessageRecord[];
  artworks: ArtworkRecord[];
  users: UserProfileRecord[];
  counts?: AdminDashboardCounts;
}

export function AdminAnalytics({
  orders,
  enquiries,
  workshopRegistrations,
  contactMessages,
  artworks,
  users,
  counts,
}: AdminAnalyticsProps) {
  const totalRevenue = orders.reduce((s, o) => s + o.paidAmountInr, 0);
  const totalOutstanding = orders.reduce((s, o) => s + o.outstandingInr, 0);
  const totalBooked = orders.reduce((s, o) => s + o.totalInr, 0);
  const enquiriesTotal = enquiries.length || counts?.enquiriesTotal || 0;
  const newEnquiries = enquiries.length
    ? enquiries.filter((e) => e.status === 'new').length
    : counts?.enquiriesNew || 0;
  const workshopsTotal = workshopRegistrations.length || counts?.workshopRegistrationsTotal || 0;
  const newWorkshops = workshopRegistrations.length
    ? workshopRegistrations.filter((w) => w.status === 'new').length
    : counts?.workshopRegistrationsNew || 0;
  const contactsTotal = contactMessages.length || counts?.contactMessagesTotal || 0;
  const newContacts = contactMessages.length
    ? contactMessages.filter((c) => c.status === 'new').length
    : counts?.contactMessagesNew || 0;
  const usersTotal = users.length || counts?.usersTotal || 0;

  const recentOrders = orders.slice(0, 6).reverse();
  const maxOrderVal = Math.max(
    1,
    ...recentOrders.map((o) => Math.max(o.totalInr, o.paidAmountInr, 1000))
  );

  const activityBreakdown = [
    {
      label: 'Catalogue Order Requests',
      count: enquiries.length
        ? enquiries.filter((e) => e.type === 'order_request').length
        : counts?.enquiriesOrderRequest || 0,
      color: '#B8963E',
    },
    {
      label: 'Bespoke Consultations',
      count: enquiries.length
        ? enquiries.filter((e) => e.type === 'consultation').length
        : counts?.enquiriesConsultation || 0,
      color: 'var(--rca-ink)',
    },
    {
      label: 'Workshop Registrations',
      count: workshopsTotal,
      color: '#1F6E4A',
    },
    {
      label: 'Contact Messages',
      count: contactsTotal,
      color: 'var(--rca-ink-muted)',
    },
  ];
  const maxCount = Math.max(1, ...activityBreakdown.map((t) => t.count));

  const liveCount = artworks.length
    ? artworks.filter((a) => a.status === 'live').length
    : counts?.artworksLive || 0;
  const soonCount = artworks.length
    ? artworks.filter((a) => a.status === 'coming_soon').length
    : counts?.artworksComingSoon || 0;
  const draftCount = artworks.length
    ? artworks.filter((a) => a.status === 'draft').length
    : counts?.artworksDraft || 0;
  const totalArts = Math.max(1, artworks.length || counts?.artworksTotal || 0);

  return (
    <div className="space-y-6">
      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <div className="rounded-[3px] border border-[var(--rca-border)] border-t-2 border-t-emerald-500/70 bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Verified Revenue Collected
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-emerald-500/12 text-[var(--rca-success)]">
              <IndianRupee className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-success)]">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            Of ₹{totalBooked.toLocaleString('en-IN')} confirmed order value
          </p>
        </div>

        <div className="rounded-[3px] border border-[var(--rca-border)] border-t-2 border-t-[var(--rca-gold)] bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Pending Balance Due
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] border border-[var(--rca-gold)]/30">
              <Wallet className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-gold-text)]">
            ₹{totalOutstanding.toLocaleString('en-IN')}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            Across {orders.filter((o) => o.outstandingInr > 0).length} open order(s)
          </p>
        </div>

        <div className="rounded-[3px] border border-[var(--rca-border)] border-t-2 border-t-[var(--rca-border-strong)] bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Catalogue Enquiries
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rca-surface-muted)] text-[var(--rca-ink)]">
              <Inbox className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
            {enquiriesTotal}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            {newEnquiries} new · {orders.length} converted orders
          </p>
        </div>

        <div className="rounded-[3px] border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Workshop Registrations
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rca-surface-muted)] text-[var(--rca-ink)]">
              <Calendar className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
            {workshopsTotal}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            {newWorkshops} awaiting confirmation
          </p>
        </div>

        <div className="rounded-[3px] border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Contact Messages
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rca-surface-muted)] text-[var(--rca-ink)]">
              <Mail className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
            {contactsTotal}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            {newContacts} unread · forwarded to admin email
          </p>
        </div>

        <div className="rounded-[3px] border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-ink-muted)]">
              Signed-In Users &amp; Works
            </p>
            <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[var(--rca-surface-muted)] text-[var(--rca-ink)]">
              <Users className="h-3.5 w-3.5" />
            </span>
          </div>
          <p className="mt-2 font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
            {usersTotal}
          </p>
          <p className="mt-1.5 text-xs text-[var(--rca-ink-secondary)]">
            {liveCount} live catalogue works · {soonCount} coming soon
          </p>
        </div>
      </div>

      {/* 2 Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                Revenue Analytics
              </p>
              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                Recent Orders: Collected vs Total
              </h3>
            </div>
            <div className="flex items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#B8963E]" /> Total Order
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 bg-[#1F6E4A]" /> Paid
              </span>
            </div>
          </div>

          {recentOrders.length === 0 ? (
            <div className="h-52 border border-dashed border-[var(--rca-border)] flex flex-col items-center justify-center text-xs text-[var(--rca-ink-muted)] p-6 text-center">
              <p>No confirmed orders yet.</p>
              <p className="mt-1">
                Confirm a catalogue enquiry to create an order and view revenue trends here.
              </p>
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 560 210" className="w-full h-52 min-w-[360px]">
                {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 175 - step * 145;
                  return (
                    <line
                      key={step}
                      x1="40"
                      x2="540"
                      y1={y}
                      y2={y}
                      stroke="var(--rca-border)"
                      strokeDasharray="3 3"
                    />
                  );
                })}
                {recentOrders.map((ord, idx) => {
                  const slotW = 480 / recentOrders.length;
                  const xBase = 55 + idx * slotW;
                  const totalH = Math.max(4, (ord.totalInr / maxOrderVal) * 140);
                  const paidH = Math.max(0, (ord.paidAmountInr / maxOrderVal) * 140);
                  return (
                    <g key={ord.id}>
                      <rect
                        x={xBase}
                        y={175 - totalH}
                        width={18}
                        height={totalH}
                        fill="#B8963E"
                        opacity="0.38"
                      />
                      <rect
                        x={xBase + 20}
                        y={175 - paidH}
                        width={18}
                        height={paidH}
                        fill="#1F6E4A"
                      />
                      <text
                        x={xBase + 19}
                        y={195}
                        textAnchor="middle"
                        fontSize="10"
                        fill="var(--rca-ink-muted)"
                      >
                        {ord.orderRef.slice(-4)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-6">
          <div>
            <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
              Activity Breakdown
            </p>
            <h3 className="font-display text-2xl text-[var(--rca-ink)]">
              Enquiries, Workshops &amp; Catalogue
            </h3>
          </div>

          <div className="space-y-3 text-xs">
            {activityBreakdown.map((item) => {
              const pct = Math.round((item.count / maxCount) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="text-[var(--rca-ink-secondary)]">{item.label}</span>
                    <span className="font-medium text-[var(--rca-ink)]">{item.count}</span>
                  </div>
                  <div className="h-2 w-full bg-[var(--rca-surface-muted)] overflow-hidden">
                    <div
                      className="h-full transition-all duration-500"
                      style={{ width: `${Math.max(4, pct)}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-[var(--rca-border)] pt-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] inline-flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5" />
                Catalogue Status ({artworks.length} works)
              </span>
            </div>
            <div className="h-3 w-full flex overflow-hidden bg-[var(--rca-surface-muted)]">
              <div
                style={{ width: `${(liveCount / totalArts) * 100}%`, backgroundColor: '#1F6E4A' }}
                title={`Live: ${liveCount}`}
              />
              <div
                style={{ width: `${(soonCount / totalArts) * 100}%`, backgroundColor: '#B8963E' }}
                title={`Coming Soon: ${soonCount}`}
              />
              <div
                style={{ width: `${(draftCount / totalArts) * 100}%`, backgroundColor: '#68655E' }}
                title={`Draft: ${draftCount}`}
              />
            </div>
            <div className="flex flex-wrap gap-4 text-[11px] text-[var(--rca-ink-secondary)]">
              <span>● Live ({liveCount})</span>
              <span>● Coming Soon ({soonCount})</span>
              <span>● Draft ({draftCount})</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
