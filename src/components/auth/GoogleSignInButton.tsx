'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronDown,
  CreditCard,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from './AuthProvider';

export function GoogleSignInButton({
  compact = false,
  requestDriveScope = false,
}: {
  compact?: boolean;
  requestDriveScope?: boolean;
}) {
  const { user, profile, isAdmin, isConfigured, previewStaffEmail, signInGoogle, logout } =
    useAuth();
  const [busy, setBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const handleSignIn = async () => {
    setError(null);
    setBusy(true);
    try {
      await signInGoogle({ includeDrive: requestDriveScope });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to sign in with Google');
    } finally {
      setBusy(false);
    }
  };

  if (user || previewStaffEmail) {
    const displayName =
      profile?.displayName ||
      user?.displayName ||
      user?.providerData?.find((p) => p?.displayName)?.displayName ||
      previewStaffEmail ||
      user?.email ||
      'Collector';
    const userEmail = profile?.email || user?.email || previewStaffEmail || '';
    const firstName = displayName.split(/\s+/)[0] || displayName;
    const isStaff = isAdmin;

    return (
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-1 sm:pl-1.5 sm:pr-3 sm:py-1 text-xs text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors"
        >
          {user?.photoURL ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.photoURL}
              alt={displayName}
              className="h-7 w-7 rounded-full border border-[var(--rca-border)] object-cover"
            />
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--rca-gold-tint)] border border-[var(--rca-gold)]/40 font-ui text-[11px] font-semibold uppercase text-[var(--rca-gold-text)]">
              {displayName.charAt(0)}
            </span>
          )}
          <span className="hidden sm:inline max-w-[96px] truncate font-ui text-[11px] uppercase tracking-[0.1em]">
            {compact ? firstName : displayName}
          </span>
          <ChevronDown
            className={`hidden sm:inline h-3.5 w-3.5 text-[var(--rca-ink-muted)] transition-transform ${
              menuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-2 w-60 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-2 shadow-2xl z-50"
          >
            <div className="px-3 py-2.5 border-b border-[var(--rca-border)]">
              <p className="text-sm font-medium text-[var(--rca-ink)] truncate">{displayName}</p>
              {userEmail && (
                <p className="text-[11px] text-[var(--rca-ink-muted)] truncate">{userEmail}</p>
              )}
            </div>

            <div className="py-1.5 space-y-0.5 text-xs">
              <Link
                href="/dashboard"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[var(--rca-ink)] hover:bg-[var(--rca-canvas-warm)] transition-colors"
              >
                <LayoutDashboard className="h-4 w-4 text-[var(--rca-gold-text)]" />
                <span>My Dashboard</span>
              </Link>

              <Link
                href="/pay"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-[var(--rca-ink)] hover:bg-[var(--rca-canvas-warm)] transition-colors"
              >
                <CreditCard className="h-4 w-4 text-[var(--rca-gold-text)]" />
                <span>Pay Order</span>
              </Link>

              {isStaff && (
                <Link
                  href="/admin"
                  role="menuitem"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2 font-medium text-[var(--rca-gold-text)] hover:bg-[var(--rca-gold-tint)] transition-colors"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Admin Studio Panel</span>
                </Link>
              )}
            </div>

            <div className="pt-1 border-t border-[var(--rca-border)]">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  logout();
                }}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-[var(--rca-danger)] hover:bg-red-500/10 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-end shrink-0">
      <button
        type="button"
        onClick={handleSignIn}
        disabled={busy}
        title={
          isConfigured
            ? 'Sign in with Google'
            : 'Configure NEXT_PUBLIC_FIREBASE_* keys to enable live Google Sign-In'
        }
        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 sm:px-3 py-1.5 text-[10px] sm:text-[11px] font-ui uppercase tracking-[0.06em] sm:tracking-[0.1em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors disabled:opacity-50 whitespace-nowrap"
      >
        <svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        <span>{busy ? '...' : compact ? 'Sign In' : 'Google Sign In'}</span>
      </button>
      {error && (
        <span className="absolute right-0 top-full mt-1.5 z-50 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-red-300 bg-[var(--rca-card)] px-2.5 py-1.5 text-[11px] text-[#9E2A2B] shadow-lg">
          {error}
        </span>
      )}
    </div>
  );
}
