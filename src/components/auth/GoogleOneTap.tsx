'use client';

import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { useAuth } from './AuthProvider';
import { googleClientId } from '@/lib/firebase/client';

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
            use_fedcm_for_prompt?: boolean;
          }) => void;
          prompt: () => void;
          cancel: () => void;
        };
      };
    };
  }
}

export function GoogleOneTap() {
  const { user, loading, isConfigured, signInWithOneTap } = useAuth();
  const promptedRef = useRef(false);

  const initOneTap = () => {
    if (
      promptedRef.current ||
      loading ||
      user ||
      !isConfigured ||
      !googleClientId ||
      !window.google?.accounts?.id
    ) {
      return;
    }

    promptedRef.current = true;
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
        use_fedcm_for_prompt: true,
      });
      window.google.accounts.id.prompt();
    } catch {
      // Fail quietly if browser blocks third-party FedCM/GSI in headless/sandbox environments
    }
  };

  useEffect(() => {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, user, isConfigured]);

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
