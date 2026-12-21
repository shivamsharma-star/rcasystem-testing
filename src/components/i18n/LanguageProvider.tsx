'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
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
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key) => translate('en', key),
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<SupportedLanguage>('en');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('rca_lang');
      if (isSupportedLanguage(saved)) {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {}
  }, []);

  const setLang = useCallback((next: SupportedLanguage) => {
    setLangState(next);
    document.documentElement.lang = next;
    try {
      window.localStorage.setItem('rca_lang', next);
    } catch {}
  }, []);

  const t = useCallback((key: keyof TranslationDict) => translate(lang, key), [lang]);

  return (
    <LanguageContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
