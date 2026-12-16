'use client';

import React, { useState } from 'react';
import Link from 'next/link';

export default function UnsubscribePage() {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleUnsubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch('/api/subscribers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const json = (await res.json()) as { message?: string; error?: string };
      setMessage(json.message || json.error || 'Subscription status updated.');
    } catch {
      setMessage('Unable to process request right now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="py-20">
      <div className="rca-container max-w-lg">
        <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)] mb-2">
          Email Preferences
        </p>
        <h1 className="font-display text-4xl text-[var(--rca-ink)] mb-4">Unsubscribe</h1>
        <p className="text-sm text-[var(--rca-ink-secondary)] mb-8">
          Enter your email address below to opt out of forthcoming collection announcements from
          Richa Chandrawanshi Arts.
        </p>

        <form onSubmit={handleUnsubscribe} className="space-y-4 border border-[var(--rca-border)] p-6 bg-[var(--rca-card)]">
          <div>
            <label
              htmlFor="unsub-email"
              className="block font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-ink-secondary)] mb-1.5"
            >
              Email Address *
            </label>
            <input
              id="unsub-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[var(--rca-border-strong)] px-3.5 py-2.5 text-sm"
            />
          </div>
          {message && <p className="text-xs text-[var(--rca-ink)]">{message}</p>}
          <button
            type="submit"
            disabled={busy}
            className="rca-btn-primary px-6 py-2.5 text-xs"
          >
            {busy ? 'Updating...' : 'Unsubscribe'}
          </button>
        </form>

        <p className="mt-6 text-xs text-[var(--rca-ink-muted)]">
          <Link href="/" className="underline">Return to Gallery Home</Link>
        </p>
      </div>
    </div>
  );
}
