import type { Metadata } from 'next';
import { ExternalLink, Globe, Users } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Developed by Softmax.in',
  description:
    'Richa Chandrawanshi Arts web platform engineered and maintained by Softmax.in.',
  alternates: {
    canonical: '/devlopedby',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function DevelopedByPage() {
  return (
    <section className="min-h-[70vh] bg-[var(--rca-canvas-warm)] py-20 md:py-28 flex items-center">
      <div className="rca-container max-w-3xl">
        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-8 sm:p-12 shadow-sm space-y-8">
          <div className="space-y-3 border-b border-[var(--rca-border)] pb-6">
            <p className="font-ui text-xs uppercase tracking-[0.22em] text-[var(--rca-gold-text)]">
              Technology Partner
            </p>
            <h1 className="font-display text-4xl sm:text-5xl text-[var(--rca-ink)]">
              Developed by Softmax.in
            </h1>
            <p className="text-sm sm:text-base leading-relaxed text-[var(--rca-ink-secondary)] max-w-2xl">
              The digital gallery, bespoke order management workflow, payment portal, and studio
              administration platform for Richa Chandrawanshi Arts are designed and engineered by
              Softmax.in.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <a
              href="https://softmax.in"
              target="_blank"
              rel="noopener noreferrer"
              className="group border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] p-6 space-y-3 hover:border-[var(--rca-gold)] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]">
                  <Globe className="h-5 w-5" aria-hidden="true" />
                </span>
                <ExternalLink
                  className="h-4 w-4 text-[var(--rca-ink-muted)] group-hover:text-[var(--rca-gold-text)] transition-colors"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors">
                  softmax.in
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--rca-ink-secondary)]">
                  Visit Softmax.in for custom web applications, e-commerce platforms, and digital
                  product engineering.
                </p>
              </div>
            </a>

            <a
              href="https://clients.softmax.in"
              target="_blank"
              rel="noopener noreferrer"
              className="group border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] p-6 space-y-3 hover:border-[var(--rca-gold)] transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--rca-gold)]/40 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]">
                  <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <ExternalLink
                  className="h-4 w-4 text-[var(--rca-ink-muted)] group-hover:text-[var(--rca-gold-text)] transition-colors"
                  aria-hidden="true"
                />
              </div>
              <div>
                <h2 className="font-display text-2xl text-[var(--rca-ink)] group-hover:text-[var(--rca-gold-text)] transition-colors">
                  clients.softmax.in
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[var(--rca-ink-secondary)]">
                  Explore live client showcases, project portfolios, and client portal access from
                  Softmax.in.
                </p>
              </div>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
