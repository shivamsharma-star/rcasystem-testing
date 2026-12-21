'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import {
  isSupportedLanguage,
  translate,
  type SupportedLanguage,
  type TranslationDict,
} from '@/lib/i18n/translations';

interface LanguageContextValue {
  lang: SupportedLanguage;
  setLang: (next: SupportedLanguage) => void;
  t: (key: keyof TranslationDict) => string;
  isTranslating: boolean;
}

type GoogleTranslateConstructor = new (
  options: {
    pageLanguage: string;
    includedLanguages?: string;
    autoDisplay?: boolean;
  },
  elementId: string
) => unknown;

type WindowWithGoogleTranslate = Window & {
  googleTranslateElementInit?: () => void;
  google?: {
    translate?: {
      TranslateElement?: GoogleTranslateConstructor;
    };
  };
  __rcaDomPatchedForTranslate?: boolean;
};

const INCLUDED_LANGS = 'en,hi,kn,te,ta,ml';
const GT_SCRIPT_ID = 'rca-google-translate-script';

function clearGoogTransCookies() {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  const expires = 'Thu, 01 Jan 1970 00:00:00 UTC';
  document.cookie = `googtrans=; expires=${expires}; path=/`;
  if (host) {
    document.cookie = `googtrans=; expires=${expires}; path=/; domain=${host}`;
    document.cookie = `googtrans=; expires=${expires}; path=/; domain=.${host}`;
    const parts = host.split('.');
    if (parts.length >= 2) {
      const rootDomain = parts.slice(-2).join('.');
      document.cookie = `googtrans=; expires=${expires}; path=/; domain=.${rootDomain}`;
    }
  }
}

function setGoogTransCookie(lang: SupportedLanguage) {
  if (typeof document === 'undefined') return;
  if (lang === 'en') {
    clearGoogTransCookies();
    return;
  }
  const value = `/en/${lang}`;
  document.cookie = `googtrans=${value}; path=/`;
  const host = window.location.hostname;
  if (host && host !== 'localhost' && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    document.cookie = `googtrans=${value}; path=/; domain=.${host}`;
  }
}

/**
 * Prevents React 19 NotFoundError crashes when Google Translate wraps text nodes
 * in <font> elements during Next.js route transitions and re-renders.
 */
function installReactTranslateDomGuard() {
  const win = typeof window !== 'undefined' ? (window as WindowWithGoogleTranslate) : null;
  if (!win || win.__rcaDomPatchedForTranslate) return;
  win.__rcaDomPatchedForTranslate = true;

  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child && child.parentNode !== this) {
      return child;
    }
    return originalRemoveChild.call(this, child) as T;
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function <T extends Node>(
    this: Node,
    newNode: T,
    referenceNode: Node | null
  ): T {
    if (referenceNode && referenceNode.parentNode !== this) {
      return newNode;
    }
    return originalInsertBefore.call(this, newNode, referenceNode) as T;
  };
}

function triggerGoogleTranslateSelect(lang: SupportedLanguage): boolean {
  if (typeof document === 'undefined') return false;
  const combo = document.querySelector<HTMLSelectElement>('select.goog-te-combo');
  if (!combo) return false;
  const targetVal = lang === 'en' ? '' : lang;
  if (combo.value !== targetVal) {
    combo.value = targetVal;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
  } else if (lang !== 'en') {
    // Re-dispatch so newly navigated SPA content gets picked up cleanly
    combo.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return true;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => translate('en', key),
  isTranslating: false,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = Boolean(pathname?.startsWith('/admin'));
  const [lang, setLangState] = useState<SupportedLanguage>('en');
  const [isTranslating, setIsTranslating] = useState(false);
  const gtReadyRef = useRef(false);
  const pendingLangRef = useRef<SupportedLanguage>('en');
  const retryTimerRef = useRef<number | null>(null);

  const ensureGoogleTranslateLoaded = useCallback((targetLang: SupportedLanguage) => {
    if (typeof window === 'undefined' || targetLang === 'en') return;
    installReactTranslateDomGuard();
    pendingLangRef.current = targetLang;
    setGoogTransCookie(targetLang);
    setIsTranslating(true);

    const applyWhenReady = (attemptsLeft = 25) => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
      const applied = triggerGoogleTranslateSelect(pendingLangRef.current);
      if (applied) {
        window.setTimeout(() => setIsTranslating(false), 450);
        return;
      }
      if (attemptsLeft > 0) {
        retryTimerRef.current = window.setTimeout(() => applyWhenReady(attemptsLeft - 1), 200);
      } else {
        setIsTranslating(false);
      }
    };

    if (gtReadyRef.current) {
      applyWhenReady(15);
      return;
    }

    const win = window as WindowWithGoogleTranslate;
    win.googleTranslateElementInit = () => {
      const TranslateElement = win.google?.translate?.TranslateElement;
      if (!TranslateElement) {
        setIsTranslating(false);
        return;
      }
      const mount = document.getElementById('google_translate_element');
      if (mount && !mount.hasChildNodes()) {
        new TranslateElement(
          {
            pageLanguage: 'en',
            includedLanguages: INCLUDED_LANGS,
            autoDisplay: false,
          },
          'google_translate_element'
        );
      }
      gtReadyRef.current = true;
      applyWhenReady(20);
    };

    if (!document.getElementById(GT_SCRIPT_ID)) {
      const script = document.createElement('script');
      script.id = GT_SCRIPT_ID;
      script.src =
        'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      script.async = true;
      script.onerror = () => setIsTranslating(false);
      document.body.appendChild(script);
    } else {
      applyWhenReady(20);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('rca_lang');
      if (isSupportedLanguage(saved)) {
        setLangState(saved);
        document.documentElement.lang = saved;
        if (saved !== 'en' && !isAdminRoute) {
          ensureGoogleTranslateLoaded(saved);
        } else {
          clearGoogTransCookies();
        }
      }
    } catch {}
    return () => {
      if (retryTimerRef.current) {
        window.clearTimeout(retryTimerRef.current);
      }
    };
  }, [ensureGoogleTranslateLoaded, isAdminRoute]);

  // Re-apply full-page translation smoothly on client-side route navigation
  useEffect(() => {
    if (isAdminRoute) {
      clearGoogTransCookies();
      return;
    }
    if (lang !== 'en') {
      const timer = window.setTimeout(() => {
        ensureGoogleTranslateLoaded(lang);
      }, 280);
      return () => window.clearTimeout(timer);
    }
  }, [pathname, lang, isAdminRoute, ensureGoogleTranslateLoaded]);

  const setLang = useCallback(
    (next: SupportedLanguage) => {
      setLangState(next);
      document.documentElement.lang = next;
      try {
        window.localStorage.setItem('rca_lang', next);
      } catch {}

      if (isAdminRoute) return;

      if (next === 'en') {
        const hadGtActive =
          gtReadyRef.current ||
          Boolean(document.querySelector('select.goog-te-combo')) ||
          document.documentElement.classList.contains('translated-ltr') ||
          document.documentElement.classList.contains('translated-rtl');
        clearGoogTransCookies();
        if (hadGtActive) {
          triggerGoogleTranslateSelect('en');
          window.location.reload();
        }
        return;
      }

      ensureGoogleTranslateLoaded(next);
    },
    [ensureGoogleTranslateLoaded, isAdminRoute]
  );

  const t = useCallback((key: keyof TranslationDict) => translate(lang, key), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, isTranslating }}>
      <div
        id="google_translate_element"
        aria-hidden="true"
        className="rca-gt-mount notranslate"
        translate="no"
      />
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
