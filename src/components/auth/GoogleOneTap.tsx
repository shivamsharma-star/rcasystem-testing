'use client';

import { useCallback, useEffect, useRef } from 'react';
import Script from 'next/script';
import { useAuth } from './AuthProvider';
import { googleClientId, isGoogleClientIdInvalid } from '@/lib/firebase/client';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
            auto_select?: boolean;
            cancel_on_tap_outside?: boolean;
            context?: 'signin' | 'signup' | 'use';
            itp_support?: boolean;
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: (
            momentListener?: (notification: {
              isNotDisplayed?: () => boolean;
              getNotDisplayedReason?: () => string;
              isSkippedMoment?: () => boolean;
              getSkippedReason?: () => string;
            }) => void
          ) => void;
          cancel: () => void;
        };
      };
    };
  }
}

export function GoogleOneTap() {
  const { user, loading, isConfigured, signInWithOneTap } = useAuth();
  const initializedRef = useRef(false);

  const initOneTap = useCallback(() => {
    if (
      initializedRef.current ||
      loading ||
      user ||
      !isConfigured ||
      !googleClientId ||
      !window.google?.accounts?.id
    ) {
      return;
    }

    try {
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (response.credential) {
            try {
              await signInWithOneTap(response.credential);
            } catch (err) {
              console.error('Google One Tap Firebase credential sign-in failed:', err);
            }
          }
        },
        auto_select: false,
        cancel_on_tap_outside: true,
        context: 'signin',
        itp_support: true,
        use_fedcm_for_prompt: false,
      });
      initializedRef.current = true;
      window.google.accounts.id.prompt((notification) => {
        if (notification.isNotDisplayed?.()) {
          console.info(
            '[GoogleOneTap] Not displayed:',
            notification.getNotDisplayedReason?.()
          );
        } else if (notification.isSkippedMoment?.()) {
          console.info(
            '[GoogleOneTap] Skipped:',
            notification.getSkippedReason?.()
          );
        }
      });
    } catch (err) {
      console.warn('[GoogleOneTap] Initialization error:', err);
    }
  }, [loading, user, isConfigured, signInWithOneTap]);

  useEffect(() => {
    if (isGoogleClientIdInvalid) {
      console.warn(
        '[GoogleOneTap] NEXT_PUBLIC_GOOGLE_CLIENT_ID is invalid (must end with .apps.googleusercontent.com, not a Firebase API key).'
      );
      return;
    }
    if (!loading && !user && isConfigured && googleClientId && window.google?.accounts?.id) {
      initOneTap();
    }
    return () => {
      try {
        window.google?.accounts?.id?.cancel();
      } catch {
        // ignore cleanup error
      }
    };
  }, [loading, user, isConfigured, initOneTap]);

  if (!isConfigured || !googleClientId || user) {
    return null;
  }

  return (
    <Script
      src="https://accounts.google.com/gsi/client"
      strategy="afterInteractive"
      onLoad={initOneTap}
    />
  );
}
