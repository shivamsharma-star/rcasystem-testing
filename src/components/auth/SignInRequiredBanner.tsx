'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { GoogleSignInButton } from './GoogleSignInButton';

export function SignInRequiredBanner({ actionLabel = 'submit this form' }: { actionLabel?: string }) {
  const { user, previewStaffEmail, isConfigured, enablePreviewStaff } = useAuth();

  if (user || previewStaffEmail) return null;

  return (
    <div className="border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <Lock className="h-4 w-4 text-[var(--rca-gold-text)] shrink-0 mt-0.5" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-ui text-xs uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
            Google Sign-In Required
          </p>
          <p className="text-xs text-[var(--rca-ink-secondary)]">
            Please sign in with Google (or One Tap) before you can {actionLabel}. Your verified
            email and activity will be saved to your collector dashboard.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <GoogleSignInButton />
        {!isConfigured && (
          <button
            type="button"
            onClick={() => enablePreviewStaff('collector@rca.local')}
            className="rca-btn-primary px-3.5 py-2 text-[10px]"
          >
            Preview Sign-In
          </button>
        )}
      </div>
    </div>
  );
}
