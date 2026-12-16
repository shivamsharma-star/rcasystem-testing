'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Hardware-locked Dark Mode Ambient Light Glow.
 * Uses native GPU custom CSS cursor (0ms lag, never drags behind mouse)
 * while casting a warm champagne-gold light aura in Dark Mode.
 */
export function LuxuryCursor() {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const visibleRef = useRef(false);

  const [enabled, setEnabled] = useState(false);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const fine = window.matchMedia?.('(pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;

    setEnabled(true);

    const syncTheme = () => {
      setIsDark(document.documentElement.dataset.theme === 'dark');
    };
    syncTheme();

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    const onMove = (e: MouseEvent) => {
      if (!glowRef.current) return;
      glowRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      if (!visibleRef.current) {
        visibleRef.current = true;
        glowRef.current.style.visibility = 'visible';
      }
    };

    const onLeave = () => {
      visibleRef.current = false;
      if (glowRef.current) {
        glowRef.current.style.visibility = 'hidden';
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      observer.disconnect();
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!enabled || !isDark) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      <div
        ref={glowRef}
        className="fixed left-0 top-0 -ml-40 -mt-40 h-80 w-80 rounded-full will-change-transform"
        style={{
          visibility: 'hidden',
          background:
            'radial-gradient(circle, rgba(223,192,114,0.24) 0%, rgba(184,150,62,0.09) 42%, rgba(0,0,0,0) 72%)',
          mixBlendMode: 'screen',
        }}
      />
    </div>
  );
}
