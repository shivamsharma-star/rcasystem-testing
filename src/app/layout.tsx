import type { Metadata } from 'next';
import Script from 'next/script';
import './globals.css';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { LanguageProvider } from '@/components/i18n/LanguageProvider';
import { StudioPreloader } from '@/components/layout/StudioPreloader';
import { GoogleOneTap } from '@/components/auth/GoogleOneTap';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ConsentBanner } from '@/components/layout/ConsentBanner';
import { WhatsAppConcierge } from '@/components/layout/WhatsAppConcierge';
import { ScrollProgressBar } from '@/components/ui/ScrollProgressBar';
import { LuxuryCursor } from '@/components/ui/LuxuryCursor';
import { getCatalogueNavData, getSiteSettings, getWorkshopsData } from '@/lib/firebase/repository';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { getWorkshopStartDate, isWorkshopUpcomingOrOngoing } from '@/lib/workshopDates';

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
  const [{ groups, themes }, settings, workshopsData] = await Promise.all([
    getCatalogueNavData(),
    getSiteSettings(),
    getWorkshopsData(false),
  ]);

  const todayIso = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const nextWorkshop =
    workshopsData.events
      .filter((ev) => isWorkshopUpcomingOrOngoing(ev, todayIso))
      .sort((a, b) => getWorkshopStartDate(a).localeCompare(getWorkshopStartDate(b)))[0] || null;

  const sameAsLinks = [settings.contact.instagramUrl, settings.contact.facebookUrl].filter(
    (u): u is string => Boolean(u && u.trim())
  );

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Richa Chandrawanshi Arts',
    alternateName: 'RCA',
    url: siteUrl,
    email: settings.contact.email,
    sameAs: sameAsLinks,
    ...(settings.contact.studioAddress
      ? {
          address: {
            '@type': 'PostalAddress',
            streetAddress: 'Mahadev Stationary, 1st Floor, Banjara Layout Main Road, Horamavu Agara, Horamavu',
            addressLocality: 'Bengaluru',
            addressRegion: 'Karnataka',
            postalCode: '560113',
            addressCountry: 'IN',
          },
        }
      : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      telephone: `+${settings.contact.whatsappNumber}`,
      contactType: 'customer service',
      areaServed: 'IN',
    },
  };

  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('rca_theme_mode');document.documentElement.dataset.theme=t==='dark'?'dark':'light';}catch(e){document.documentElement.dataset.theme='light';}})();`,
          }}
        />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Inter:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--rca-canvas)] text-[var(--rca-ink)]">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){
              c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
              t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
              y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
          })(window, document, "clarity", "script", "zx3hj2cbsu");`}
        </Script>
        <ThemeProvider>
          <LanguageProvider>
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
            <Header groups={groups} themes={themes} settings={settings} nextWorkshop={nextWorkshop} />
            <main id="main-content" className="flex-1">
              {children}
            </main>
            <Footer settings={settings} />
            <WhatsAppConcierge
              whatsappNumber={settings.contact.whatsappNumber}
              whatsappDisplay={settings.contact.whatsappDisplay}
              brandName={settings.brandName}
            />
            <ConsentBanner />
          </AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}