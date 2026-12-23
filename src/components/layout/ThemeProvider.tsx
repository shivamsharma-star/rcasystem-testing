'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type ThemeMode = 'light' | 'dark';

const ThemeContext = createContext<{
  theme: ThemeMode;
  toggleTheme: () => void;
}>({
  theme: 'light',
  toggleTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeMode>('light');

  useEffect(() => {
    const saved = window.localStorage.getItem('rca_theme_mode');
    const initial: ThemeMode = saved === 'dark' ? 'dark' : 'light';
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      document.documentElement.dataset.theme = next;
      window.localStorage.setItem('rca_theme_mode', next);
      return next;
    });
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function ThemeToggleButton({ showLabel = false }: { showLabel?: boolean } = {}) {
  const { theme, toggleTheme } = useContext(ThemeContext);
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === 'light' ? 'Switch to dark gallery theme' : 'Switch to light gallery theme'}
      title={theme === 'light' ? 'Dark Mode' : 'Light Mode'}
      className={`inline-flex items-center justify-center border border-[var(--rca-border-strong)] bg-[var(--rca-canvas)] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors ${
        showLabel ? 'min-h-[38px] gap-1.5 rounded-full px-3 text-xs font-ui' : 'h-8 w-8'
      }`}
    >
      {theme === 'light' ? (
        <Moon className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <Sun className="h-3.5 w-3.5 text-[#DFC072]" aria-hidden="true" />
      )}
      {showLabel && <span>{theme === 'light' ? 'Dark' : 'Light'}</span>}
    </button>
  );
}
