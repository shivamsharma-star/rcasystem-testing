'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, ShieldCheck } from 'lucide-react';

export default function OrderPaymentLookupPage() {
  const router = useRouter();
  const [orderRef, setOrderRef] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = orderRef.trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter your RCA Order Reference Number.');
      return;
    }
    setError('');
    router.push(`/pay/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="min-h-[75vh] bg-[var(--rca-canvas-warm)] py-16 md:py-24 flex items-center">
      <div className="rca-container max-w-xl">
        <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-8 sm:p-10 shadow-sm space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 font-ui text-[11px] uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Secure Studio Settlement</span>
            </div>
            <h1 className="font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
              Order Payment Portal
            </h1>
            <p className="text-sm leading-relaxed text-[var(--rca-ink-secondary)]">
              Enter your RCA Order Reference Number to inspect your confirmed artwork or workshop
              line items, verify advance paid, and complete secure payment via Razorpay or UPI.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="order-ref-input"
                className="block font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-ink-muted)] mb-2"
              >
                Enter your RCA Order Reference Number *
              </label>
              <input
                id="order-ref-input"
                type="text"
                value={orderRef}
                onChange={(e) => setOrderRef(e.target.value)}
                placeholder="e.g. RCA-2026-101"
                className="w-full rounded-xl border border-[var(--rca-border-strong)] bg-white px-4 py-3 text-sm uppercase tracking-[0.08em]"
              />
              {error && <p className="mt-1.5 text-xs text-[var(--rca-danger)]">{error}</p>}
            </div>

            <button
              type="submit"
              className="rca-btn-primary w-full rounded-full py-3.5 text-xs"
            >
              <span>Open Order Payment Summary</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="pt-4 border-t border-[var(--rca-border)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--rca-ink-muted)]">
            <span>Sign in to view all orders in your Collector Dashboard.</span>
            <Link href="/dashboard" className="underline text-[var(--rca-ink)] hover:text-[var(--rca-gold-text)]">
              Open Dashboard →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
