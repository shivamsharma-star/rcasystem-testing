import { NextResponse } from 'next/server';
import { contactSchema } from '@/lib/validators';
import { verifyCaptchaChallenge } from '@/lib/captcha';
import { createContactMessage, getSiteSettings } from '@/lib/firebase/repository';
import { getAllowlistedAdminEmails, isFirebaseAdminConfigured, verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import { sendBulkStudioEmails } from '@/lib/email/welcome';

export async function POST(request: Request) {
  try {
    const signedInUser = await verifySignedInUserFromRequest(request);
    if (!signedInUser) {
      return NextResponse.json(
        { error: 'Please sign in with Google before sending a message.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Please complete all required fields' },
        { status: 400 }
      );
    }

    if (!verifyCaptchaChallenge(parsed.data.captchaToken, parsed.data.captchaInput)) {
      return NextResponse.json(
        { error: 'Incorrect or expired CAPTCHA code. Please verify and try again.' },
        { status: 400 }
      );
    }

    const authoritativeName = signedInUser.name?.trim() || parsed.data.customerName;
    const authoritativeEmail = signedInUser.email || parsed.data.email;

    const settings = await getSiteSettings();
    const adminRecipients = Array.from(
      new Set([
        settings.contact.email,
        ...getAllowlistedAdminEmails(),
      ].filter((e) => e && e.includes('@')))
    );

    const extraSummary =
      parsed.data.customAnswers && Object.keys(parsed.data.customAnswers).length > 0
        ? `\n\nAdditional Fields:\n${Object.entries(parsed.data.customAnswers)
            .map(([k, v]) => `- ${k}: ${v}`)
            .join('\n')}`
        : '';

    const allowAdminEmail = settings.notificationSettings?.emailAdminOnNewContact !== false;
    let emailSent = false;
    let emailStatus = allowAdminEmail ? 'no_admin_email' : 'disabled_by_admin';
    if (allowAdminEmail && adminRecipients.length > 0) {
      const mailRes = await sendBulkStudioEmails({
        recipients: adminRecipients,
        subject: `[Contact Message] ${parsed.data.subject} — ${authoritativeName}`,
        heading: `New Contact Message: ${parsed.data.subject}`,
        messageBody: `From: ${authoritativeName}\nEmail: ${authoritativeEmail}\nWhatsApp: ${parsed.data.whatsappNumber}\n\nMessage:\n${parsed.data.message}${extraSummary}`,
      });
      emailSent = mailRes.sentCount > 0;
      emailStatus = mailRes.status;
    }

    if (
      settings.notificationSettings?.fcmEnabled &&
      settings.notificationSettings?.notifyOnNewSubmission
    ) {
      await sendAdminFcmPushNotification({
        title: `New Contact: ${parsed.data.subject}`,
        body: `From ${authoritativeName} (${authoritativeEmail})`,
        link: '/admin',
      }).catch(() => {});
    }

    const saved = await createContactMessage({
      userId: signedInUser.uid,
      customerName: authoritativeName,
      email: authoritativeEmail,
      whatsappNumber: parsed.data.whatsappNumber,
      subject: parsed.data.subject,
      message: parsed.data.message,
      customAnswers: parsed.data.customAnswers,
      emailSent,
      emailStatus,
    });

    return NextResponse.json({
      ok: true,
      id: saved.id,
      record: saved,
      emailSent,
      persistedToFirestore: isFirebaseAdminConfigured,
      message: 'Thank you for writing to Richa Chandrawanshi Arts. Your message has been received and forwarded to the team.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to send message' }, { status: 500 });
  }
}
