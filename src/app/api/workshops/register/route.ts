import { NextResponse } from 'next/server';
import {
  createWorkshopRegistration,
  getSiteSettings,
  updateUserSelfProfile,
} from '@/lib/firebase/repository';
import { isFirebaseAdminConfigured, verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import { getAdminNotificationRecipients, sendBulkStudioEmails } from '@/lib/email/welcome';
import { resolveFormFields } from '@/lib/formDefaults';
import type { WorkshopType } from '@/types/rca';

export async function POST(request: Request) {
  try {
    const signedInUser = await verifySignedInUserFromRequest(request);
    if (!signedInUser) {
      return NextResponse.json(
        { error: 'Please sign in with Google before registering for a workshop.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      mode?: 'event' | 'private';
      eventId?: string;
      eventTitle?: string;
      workshopType?: WorkshopType;
      city?: string;
      eventDate?: string;
      customerName?: string;
      whatsappNumber?: string;
      email?: string;
      location?: string;
      preferredDate?: string;
      preferredTime?: string;
      notes?: string;
      customAnswers?: Record<string, string>;
    };

    const settings = await getSiteSettings();
    const formFields = resolveFormFields('workshop', settings).filter((f) => f.active);

    const authoritativeName = signedInUser.name?.trim() || body.customerName?.trim() || '';
    const authoritativeEmail = signedInUser.email || body.email?.trim() || '';
    const cleanWhatsapp = body.whatsappNumber?.trim() || '';

    if (!authoritativeName || !cleanWhatsapp || !authoritativeEmail) {
      return NextResponse.json(
        { error: 'Name, WhatsApp number, and email are required.' },
        { status: 400 }
      );
    }

    const customAnswers = body.customAnswers || {};
    for (const f of formFields) {
      if (!f.required) continue;
      if (f.key === 'customerName' || f.key === 'email' || f.key === 'whatsappNumber') continue;
      const val =
        f.key === 'location'
          ? body.location
          : f.key === 'preferredDate'
          ? body.preferredDate
          : f.key === 'preferredTime'
          ? body.preferredTime
          : f.key === 'notes'
          ? body.notes
          : customAnswers[f.label];
      if (!String(val || '').trim()) {
        return NextResponse.json(
          { error: `Please fill in the required field: ${f.label}` },
          { status: 400 }
        );
      }
    }

    const workshopType: WorkshopType =
      body.mode === 'private' ? 'private' : body.workshopType || 'offline';

    const record = await createWorkshopRegistration({
      userId: signedInUser.uid,
      eventId: body.eventId || 'private-workshop',
      eventTitle: body.eventTitle || 'Private Workshop Enquiry',
      workshopType,
      city: body.location?.trim() || body.city?.trim() || 'N/A',
      eventDate: body.preferredDate?.trim() || body.eventDate?.trim() || 'TBD',
      customerName: authoritativeName,
      email: authoritativeEmail,
      whatsappNumber: cleanWhatsapp,
      location: body.location?.trim() || undefined,
      preferredDate: body.preferredDate?.trim() || undefined,
      preferredTime: body.preferredTime?.trim() || undefined,
      notes: body.notes?.trim() || 'Workshop registration request',
      customAnswers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
    });

    await updateUserSelfProfile(signedInUser.uid, {
      displayName: authoritativeName,
      whatsappNumber: cleanWhatsapp,
    });

    const notif = settings.notificationSettings;
    if (notif?.emailAdminOnNewWorkshop !== false) {
      const recipients = Array.from(
        new Set([settings.contact.email, ...getAdminNotificationRecipients()].filter((e) => e && e.includes('@')))
      );
      if (recipients.length > 0) {
        await sendBulkStudioEmails({
          recipients,
          subject: `[Workshop Registration] ${authoritativeName} — ${record.eventTitle}`,
          heading: 'New Workshop Seat Registration',
          messageBody: `Workshop: ${record.eventTitle} (${record.workshopType})\nName: ${authoritativeName}\nEmail: ${authoritativeEmail}\nWhatsApp: ${cleanWhatsapp}\nCity/Location: ${record.location || record.city}\nPreferred Date/Time: ${record.preferredDate || record.eventDate} ${record.preferredTime || ''}\nNotes: ${record.notes || '—'}`,
        }).catch(() => {});
      }
    }

    if (notif?.fcmEnabled && notif?.notifyOnNewSubmission) {
      await sendAdminFcmPushNotification({
        title: 'New Workshop Registration',
        body: `${authoritativeName} — ${record.eventTitle}`,
        link: '/admin',
      }).catch(() => {});
    }

    return NextResponse.json({
      id: record.id,
      registration: record,
      persistedToFirestore: isFirebaseAdminConfigured,
      message:
        'Workshop registration received. Seat confirmation and payment details will be shared on WhatsApp.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to submit workshop request' }, { status: 500 });
  }
}
