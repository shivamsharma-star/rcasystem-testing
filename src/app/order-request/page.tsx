import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings, getAllCatalogueData } from '@/lib/firebase/repository';
import { resolveFormFields } from '@/lib/formDefaults';
import { OrderRequestForm } from '@/components/forms/OrderRequestForm';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order & Enquiry Request',
  description:
    'Submit an artwork enquiry or bespoke order request to Richa Chandrawanshi Arts. Studio confirms orders prior to payment.',
};

export default async function OrderRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ artwork?: string; variant?: string; type?: string }>;
}) {
  const sp = await searchParams;
  const [{ artworks, themes, sizes }, settings] = await Promise.all([
    getAllCatalogueData(false),
    getSiteSettings(),
  ]);

  const isConsultation = sp.type === 'consultation';

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container max-w-4xl">
        <div className="mb-8 space-y-2.5">
          <h1 className="font-display italic text-4xl sm:text-5xl text-[var(--rca-ink)]">
            {isConsultation ? 'Create with Richa' : 'Request an artwork'}
          </h1>
          <p className="text-sm sm:text-base text-[var(--rca-ink-secondary)] max-w-2xl">
            Share your preferred piece, size in inches, or custom idea. This sends your request to
            the studio and we&apos;ll confirm the quote and next steps.
          </p>
        </div>

        <OrderRequestForm
          artworks={artworks}
          themes={themes}
          sizes={sizes}
          customFormFields={resolveFormFields('enquiry', settings)}
          initialArtworkSlug={sp.artwork}
          initialVariantId={sp.variant}
          initialType={sp.type === 'consultation' ? 'consultation' : 'order_request'}
        />
      </div>
    </div>
  );
}
