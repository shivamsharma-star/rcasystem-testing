import { NextResponse } from 'next/server';
import { orderRequestSchema } from '@/lib/validators';
import { createEnquiry, getSiteSettings, updateUserSelfProfile } from '@/lib/firebase/repository';
import { isFirebaseAdminConfigured, verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import { getAdminNotificationRecipients, sendBulkStudioEmails } from '@/lib/email/welcome';

// Lightweight per-process rate limit for public enquiry submissions
const recentSubmissions = new Map<string, number[]>();

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const timestamps = (recentSubmissions.get(key) || []).filter((t) => now - t < windowMs);
  if (timestamps.length >= 6) return true;
  timestamps.push(now);
  recentSubmissions.set(key, timestamps);
  return false;
}

export async function POST(request: Request) {
  try {
    const signedInUser = await verifySignedInUserFromRequest(request);
    if (!signedInUser) {
      return NextResponse.json(
        { error: 'Please sign in with Google before submitting an order or enquiry request.' },
        { status: 401 }
      );
    }

    const ip = request.headers.get('x-forwarded-for') || 'local';
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many submissions in a short time. Please wait a minute and retry.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = orderRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    // Lock signed-in user's verified name & email so they cannot be altered in requests
    const authoritativeEmail = signedInUser.email || parsed.data.email;
    const authoritativeName = signedInUser.name?.trim() || parsed.data.customerName;

    const created = await createEnquiry({
      ...parsed.data,
      enquiryMode: parsed.data.enquiryMode || 'full',
      country: parsed.data.country || 'India',
      instagramId: parsed.data.instagramId || '',
      whatsappNumber: parsed.data.whatsappNumber || '',
      deliveryName: parsed.data.deliveryName || authoritativeName,
      deliveryAddress: parsed.data.deliveryAddress || '',
      pincode: parsed.data.pincode || '',
      city: parsed.data.city || '',
      state: parsed.data.state || '',
      deliveryPhone: parsed.data.deliveryPhone || parsed.data.whatsappNumber || '',
      customizationNotes: parsed.data.customizationNotes || '',
      expectedDeliveryDate: parsed.data.expectedDeliveryDate || '',
      customerName: authoritativeName,
      email: authoritativeEmail,
      userId: signedInUser.uid,
    });

    await updateUserSelfProfile(signedInUser.uid, {
      displayName: authoritativeName,
      ...(parsed.data.whatsappNumber ? { whatsappNumber: parsed.data.whatsappNumber } : {}),
      ...(parsed.data.instagramId ? { instagramId: parsed.data.instagramId } : {}),
      ...(parsed.data.deliveryAddress
        ? {
            defaultAddress: {
              deliveryAddress: parsed.data.deliveryAddress,
              pincode: parsed.data.pincode || '',
              city: parsed.data.city || '',
              state: parsed.data.state || '',
            },
          }
        : {}),
    });

    const settings = await getSiteSettings();
    const notif = settings.notificationSettings;
    const itemSummary = created.items
      .map((i) => `${i.artworkName} (${i.sizeInches}) × ${i.quantity}`)
      .join(', ');

    if (notif?.emailAdminOnNewEnquiry !== false) {
      const recipients = Array.from(
        new Set([settings.contact.email, ...getAdminNotificationRecipients()].filter((e) => e && e.includes('@')))
      );
      if (recipients.length > 0) {
        await sendBulkStudioEmails({
          recipients,
          subject: `[New Enquiry] ${authoritativeName} — ${created.type}`,
          heading: 'New Collector Enquiry Received',
          messageBody: `Customer: ${authoritativeName}\nEmail: ${authoritativeEmail}\nWhatsApp: ${parsed.data.whatsappNumber}\nType: ${created.type}\nArtworks: ${itemSummary}\nNotes: ${parsed.data.customizationNotes || '—'}`,
        }).catch(() => {});
      }
    }

    if (notif?.fcmEnabled && notif?.notifyOnNewSubmission) {
      await sendAdminFcmPushNotification({
        title: 'New Artwork / Commission Enquiry',
        body: `${authoritativeName} — ${itemSummary || created.type}`,
        link: '/admin',
      }).catch(() => {});
    }

    return NextResponse.json(
      { id: created.id, status: created.status, persistedToFirestore: isFirebaseAdminConfigured },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'Unable to submit enquiry' }, { status: 500 });
  }
}
