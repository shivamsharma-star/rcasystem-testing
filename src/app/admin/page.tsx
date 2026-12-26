import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings } from '@/lib/firebase/repository';
import { AdminWorkspace } from '@/components/admin/AdminWorkspace';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin Dashboard',
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const settings = await getSiteSettings().catch(() => null);
  return (
    <AdminWorkspace
      initialBranding={{
        brandName: settings?.brandName?.trim() || 'Richa Chandrawanshi Arts',
        brandLogoUrl: '/images/rca-logo-light.png',
        adminName: settings?.about?.adminName?.trim() || '',
        adminTitle: settings?.about?.adminTitle?.trim() || '',
        adminPhotoUrl: settings?.about?.adminPhotoUrl?.trim() || '',
      }}
    />
  );
}
