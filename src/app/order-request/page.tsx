import React from 'react';
import type { Metadata } from 'next';
import { getAllCatalogueData, getSiteSettings } from '@/lib/firebase/repository';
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

  return (
    <div className="py-12 md:py-20 bg-[var(--rca-canvas-warm)]">
      <div className="rca-container max-w-4xl">
        <div className="mb-10 space-y-3">
          <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
            Studio Commission &amp; Order Request
          </p>
          <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">
            Request an Artwork or Consultation
          </h1>
          <p className="text-sm sm:text-base text-[var(--rca-ink-secondary)] max-w-2xl">
            Every work at Richa Chandrawanshi Arts is handcrafted to order. Share your preferred
            piece, inch size, and delivery destination—our studio will confirm availability and
            share your official order link.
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
