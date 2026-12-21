'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Globe } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '@/lib/i18n/translations';
import { useLanguage } from './LanguageProvider';

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t, isTranslating } = useLanguage();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const active = SUPPORTED_LANGUAGES.find((l) => l.code === lang) || SUPPORTED_LANGUAGES[0];

  return (
    <div ref={ref} className="relative notranslate" translate="no">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`${t('nav_language')}: ${active.englishLabel}`}
        className={`inline-flex items-center justify-center gap-1 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors ${
          compact ? 'h-8 px-2 text-[10px]' : 'min-h-[38px] px-3 text-xs'
        }`}
      >
        <Globe
          className={`h-3.5 w-3.5 text-[var(--rca-gold-text)] shrink-0 ${
            isTranslating ? 'animate-spin' : ''
          }`}
          aria-hidden="true"
        />
        <span className="font-ui font-medium">{active.shortLabel}</span>
        <ChevronDown className="h-3 w-3 text-[var(--rca-ink-muted)]" aria-hidden="true" />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('nav_language')}
          className="absolute right-0 top-full mt-2 w-44 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1.5 shadow-2xl z-50"
        >
          {SUPPORTED_LANGUAGES.map((opt) => {
            const selected = opt.code === lang;
            return (
              <li key={opt.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setLang(opt.code);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] font-semibold'
                      : 'text-[var(--rca-ink)] hover:bg-[var(--rca-canvas-warm)]'
                  }`}
                >
                  <span>{opt.nativeLabel}</span>
                  <span className="font-ui text-[10px] uppercase tracking-wide text-[var(--rca-ink-muted)]">
                    {opt.englishLabel}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
