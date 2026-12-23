'use client';

export type RcaAnalyticsEvent =
  | 'enquire_click'
  | 'whatsapp_click'
  | 'form_submit'
  | 'workshop_register'
  | 'payment_link_open'
  | 'payment_success'
  | 'upi_app_launch';

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
  }
}

export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem('rca_analytics_consent') === 'granted';
}

export function trackEvent(
  eventName: RcaAnalyticsEvent,
  params: Record<string, string | number | boolean | undefined> = {}
) {
  if (typeof window === 'undefined') return;
  if (!hasAnalyticsConsent()) return;

  if (typeof window.gtag === 'function') {
    window.gtag('event', eventName, params);
  }
}
