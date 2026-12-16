'use client';

import React, { useEffect, useState } from 'react';
import Script from 'next/script';

const gaId =
  process.env.NEXT_PUBLIC_GA_ID || process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || '';

export function ConsentBanner() {
  const [choice, setChoice] = useState<'granted' | 'denied' | null>('granted');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem('rca_analytics_consent');
    if (saved === 'granted' || saved === 'denied') {
      setChoice(saved);
      setVisible(false);
    } else {
      setChoice(null);
      setVisible(true);
    }
  }, []);

  const decide = (next: 'granted' | 'denied') => {
    window.localStorage.setItem('rca_analytics_consent', next);
    setChoice(next);
    setVisible(false);
  };

  return (
    <>
      {choice === 'granted' && gaId && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
            strategy="afterInteractive"
          />
          <Script id="rca-ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true});`}
          </Script>
        </>
      )}

      {visible && (
        <aside
          aria-label="Analytics privacy consent"
          className="fixed bottom-5 left-5 right-5 sm:right-auto sm:max-w-sm z-50 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-5 shadow-2xl"
        >
          <p className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)] mb-1">
            Privacy &amp; Analytics
          </p>
          <p className="text-xs leading-relaxed text-[var(--rca-ink-secondary)] mb-4">
            We use essential session storage for Google Sign-In and optional privacy-friendly analytics
            to understand which collections resonate with collectors.
          </p>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => decide('denied')}
              className="px-3 py-1.5 text-xs font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
            >
              Decline
            </button>
            <button
              type="button"
              onClick={() => decide('granted')}
              className="rca-btn-primary px-4 py-1.5 text-xs"
            >
              Accept
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
