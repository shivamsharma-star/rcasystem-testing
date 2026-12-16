'use client';

import React, { useState } from 'react';
import { Check, Share2 } from 'lucide-react';

export function ShareArticleButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex items-center gap-2 border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase tracking-[0.14em] text-[var(--rca-ink)] hover:border-[var(--rca-ink)]"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-[#1F6E4A]" /> : <Share2 className="h-3.5 w-3.5" />}
      <span>{copied ? 'Link Copied' : 'Share Article'}</span>
    </button>
  );
}
