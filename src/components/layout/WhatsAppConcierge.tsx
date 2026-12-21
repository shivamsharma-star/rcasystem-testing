'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { trackEvent } from '@/lib/analytics';

export function WhatsAppConcierge({
  whatsappNumber,
  whatsappDisplay,
  brandName,
}: {
  whatsappNumber: string;
  whatsappDisplay: string;
  brandName: string;
}) {
  const pathname = usePathname();
  if (
    pathname?.startsWith('/admin') ||
    pathname?.startsWith('/order-request') ||
    pathname?.startsWith('/pay/')
  ) {
    return null;
  }

  return (
    <a
      href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hello ${brandName}, I would love to enquire about an artwork or bespoke commission.`
      )}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat on WhatsApp (${whatsappDisplay})`}
      onClick={() => trackEvent('whatsapp_click', { context: 'floating_whatsapp_button' })}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-4 z-30 inline-flex items-center gap-2 rounded-full border border-[#25D366]/60 bg-[#111111] p-2.5 sm:px-4 sm:py-3 text-white shadow-2xl hover:border-[#25D366] hover:bg-[#19281E] transition-colors"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25D366] text-[#111111]">
        <MessageCircle className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
      </span>
      <span className="hidden sm:inline font-ui text-[11px] uppercase tracking-[0.16em]">WhatsApp</span>
    </a>
  );
}
