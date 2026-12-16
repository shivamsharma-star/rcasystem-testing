/**
 * Centralized Design Tokens for Richa Chandrawanshi Arts (RCA)
 * Gallery aesthetic: white, black, warm grey, and restrained gold (#B8963E).
 * Contrast verified for WCAG AA across light and dark gallery surfaces.
 */

export const RCA_TOKENS = {
  colors: {
    canvas: '#FFFFFF',
    canvasWarm: '#FAF9F6',
    surfaceMuted: '#F4F2EE',
    surfaceDark: '#111111',
    ink: '#111111',
    inkSecondary: '#4A4A4A',
    inkMuted: '#68655E', // >= 5.2:1 on #FFFFFF and #FAF9F6 (WCAG AA)
    inkInverse: '#FFFFFF',
    border: '#E5E2DC',
    borderStrong: '#C9C3B8',
    gold: '#B8963E',
    goldHover: '#9A7B2C',
    goldAccessibleText: '#84681F', // >= 4.7:1 contrast on white for small text
    goldTint: '#FBF8F1',
    success: '#1F6E4A',
    warning: '#9A6700',
    danger: '#9E2A2B',
  },
  fonts: {
    display: 'var(--font-display), "Cormorant Garamond", Georgia, serif',
    ui: 'var(--font-ui), "Jost", system-ui, sans-serif',
    body: 'var(--font-body), "Inter", system-ui, sans-serif',
  },
  typeScale: {
    hero: 'clamp(2.5rem, 5vw, 4.75rem)',
    h1: 'clamp(2rem, 3.6vw, 3.35rem)',
    h2: 'clamp(1.6rem, 2.5vw, 2.35rem)',
    h3: 'clamp(1.25rem, 1.8vw, 1.65rem)',
    lead: '1.125rem',
    body: '1rem',
    small: '0.875rem',
    eyebrow: '0.75rem',
  },
  spacing: {
    sectionY: 'clamp(3.5rem, 7vw, 6.5rem)',
    containerMax: '1360px',
    containerPaddingX: 'clamp(1.25rem, 4vw, 3rem)',
  },
  radii: {
    none: '0px',
    subtle: '2px',
    card: '4px',
    pill: '9999px',
  },
  motion: {
    easeGallery: 'cubic-bezier(0.22, 1, 0.36, 1)',
    durationFast: '180ms',
    durationBase: '320ms',
    durationSlow: '600ms',
  },
} as const;

export type RcaTokens = typeof RCA_TOKENS;
