import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { StudioPreloader } from '@/components/layout/StudioPreloader';
import { GoogleOneTap } from '@/components/auth/GoogleOneTap';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ConsentBanner } from '@/components/layout/ConsentBanner';
import { WhatsAppConcierge } from '@/components/layout/WhatsAppConcierge';
import { AiArtConcierge } from '@/components/layout/AiArtConcierge';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { LuxuryCursor } from '@/components/ui/LuxuryCursor';
import { getAllCatalogueData, getSiteSettings } from '@/lib/firebase/repository';
import { resolveMediaUrl } from '@/lib/mediaUrl';

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL
    ? `https://${(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '').replace(/^https?:\/\//, '')}`
    : 'http://localhost:3000');

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Richa Chandrawanshi Arts | Resin & Mixed-Media Art Studio',
    template: '%s | Richa Chandrawanshi Arts',
  },
  description:
    'Contemporary Indian resin & mixed-media art studio creating wall artworks, sculptural lighting, functional art, mirrors, installations, and bespoke commissions.',
  openGraph: {
    type: 'website',
    siteName: 'Richa Chandrawanshi Arts',
    title: 'Richa Chandrawanshi Arts | Art that becomes part of your space',
    description:
      'Original resin & mixed-media artworks, sculptural lighting, functional furniture, and architectural installations in India.',
  },
};

export const dynamic = 'force-dynamic';

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ groups, themes }, settings] = await Promise.all([
    getAllCatalogueData(false),
    getSiteSettings(),
  ]);

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Richa Chandrawanshi Arts',
    alternateName: 'RCA',
    url: siteUrl,
    email: settings.contact.email,
    sameAs: [settings.contact.instagramUrl],
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: `+${settings.contact.whatsappNumber}`,
      contactType: 'customer service',
      areaServed: 'IN',
    },
  };

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('rca_theme');document.documentElement.dataset.theme=t==='dark'?'dark':'light';}catch(e){}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@400;500;600&family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--rca-canvas)] text-[var(--rca-ink)]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <ThemeProvider>
          <AuthProvider>
            <StudioPreloader
              brandName={settings.brandName}
              brandTagline={settings.brandTagline}
              brandLogoUrl={settings.brandLogoUrl || undefined}
              heroVideoUrl={resolveMediaUrl(settings.heroVideoUrl) || undefined}
            />
            <LuxuryCursor />
            <ScrollProgressBar />
            <GoogleOneTap />
            <Header groups={groups} themes={themes} settings={settings} />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer settings={settings} />
            <AiArtConcierge brandName={settings.brandName} />
            <WhatsAppConcierge
              whatsappNumber={settings.contact.whatsappNumber}
              whatsappDisplay={settings.contact.whatsappDisplay}
              brandName={settings.brandName}
            />
            <ConsentBanner />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
