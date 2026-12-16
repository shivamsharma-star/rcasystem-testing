'use client';

import React from 'react';
import Link from 'next/link';

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="py-24 rca-container max-w-xl text-center space-y-5">
      <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
        Studio Recovery
      </p>
      <h1 className="font-display text-4xl text-[var(--rca-ink)]">Something went wrong</h1>
      <p className="text-sm text-[var(--rca-ink-secondary)]">
        {error.message || 'An unexpected rendering issue occurred.'}
      </p>
      <div className="flex justify-center gap-4 pt-2">
        <button
          type="button"
          onClick={() => reset()}
          className="rca-btn-primary px-6 py-2.5 text-xs"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="border border-[var(--rca-border-strong)] px-6 py-2.5 font-ui text-xs uppercase tracking-[0.14em]"
        >
          Return Home
        </Link>
      </div>
    </div>
  );
}
