import React from 'react';
import type { Metadata } from 'next';
import { getSiteSettings, getWorkshopsData } from '@/lib/firebase/repository';
import { resolveFormFields } from '@/lib/formDefaults';
import { getWorkshopEndDate, getWorkshopStartDate } from '@/lib/workshopDates';
import { WorkshopsExplorer } from '@/components/workshops/WorkshopsExplorer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Workshops',
  description:
    'Join Richa Chandrawanshi Arts for private, online, and offline resin & mixed-media workshops across India.',
  alternates: { canonical: '/workshops' },
};

export default async function WorkshopsPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const sp = await searchParams;
  const [{ config, cities, events }, settings] = await Promise.all([
    getWorkshopsData(false),
    getSiteSettings(),
  ]);
  const formFields = resolveFormFields('workshop', settings);

  const eventsJsonLd = events
    .filter((e) => e.status === 'live')
    .map((ev) => ({
      '@context': 'https://schema.org',
      '@type': 'Event',
      name: ev.title,
      startDate: `${getWorkshopStartDate(ev)}T${ev.startTime}:00+05:30`,
      endDate: `${getWorkshopEndDate(ev)}T${ev.endTime}:00+05:30`,
      description: ev.description,
      eventAttendanceMode:
        ev.type === 'online'
          ? 'https://schema.org/OnlineEventAttendanceMode'
          : 'https://schema.org/OfflineEventAttendanceMode',
      location:
        ev.type === 'online'
          ? { '@type': 'VirtualLocation', name: ev.venue }
          : { '@type': 'Place', name: ev.venue, address: { '@type': 'PostalAddress', addressLocality: ev.city, addressCountry: 'IN' } },
      organizer: { '@type': 'Organization', name: 'Richa Chandrawanshi Arts' },
    }));

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsJsonLd) }}
      />
      <WorkshopsExplorer config={config} cities={cities} events={events} formFields={formFields} initialEventId={sp.event} />
    </>
  );
}
