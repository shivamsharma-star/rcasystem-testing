import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="py-24 rca-container max-w-xl text-center space-y-5">
      <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
        404 · Gallery Page Not Found
      </p>
      <h1 className="font-display text-4xl text-[var(--rca-ink)]">
        This work is not currently on view
      </h1>
      <p className="text-sm text-[var(--rca-ink-secondary)]">
        Explore our live resin and mixed-media collections or reach out for bespoke commissions.
      </p>
      <div className="pt-2">
        <Link
          href="/collections/artworks"
          className="rca-btn-primary px-7 py-3 text-xs"
        >
          Explore Collections
        </Link>
      </div>
    </div>
  );
}
