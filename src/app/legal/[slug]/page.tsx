import React from 'react';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/firebase/repository';

export const dynamic = 'force-dynamic';

type LegalSlug = 'privacy' | 'terms' | 'shipping' | 'refund';
const VALID_SLUGS: LegalSlug[] = ['privacy', 'terms', 'shipping', 'refund'];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!VALID_SLUGS.includes(slug as LegalSlug)) return { title: 'Policy Not Found' };
  const settings = await getSiteSettings();
  const doc = settings.legal[slug as LegalSlug];
  return { title: doc.title, alternates: { canonical: `/legal/${slug}` } };
}

export default async function LegalPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!VALID_SLUGS.includes(slug as LegalSlug)) notFound();

  const settings = await getSiteSettings();
  const doc = settings.legal[slug as LegalSlug];
  const paragraphs = doc.body.split('\n\n').filter(Boolean);

  return (
    <div className="py-14 md:py-20">
      <div className="rca-container max-w-3xl space-y-6">
        <p className="font-ui text-xs uppercase tracking-[0.2em] text-[var(--rca-gold-text)]">
          Studio Policies · Updated {doc.updatedAt}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">{doc.title}</h1>
        <div className="border-t border-[var(--rca-border)] pt-6 space-y-5 text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)]">
          {paragraphs.map((p, idx) => (
            <p key={idx}>{p}</p>
          ))}
        </div>
      </div>
    </div>
  );
}
