import { NextResponse } from 'next/server';
import {
  getAdminDb,
  getAllowlistedAdminEmails,
  isFirebaseAdminConfigured,
  verifySignedInUserFromRequest,
} from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import {
  getSiteSettings,
  invalidateUserProfileCache,
  upsertUserOnSignIn,
} from '@/lib/firebase/repository';
import { sendNewUserWelcomeEmail } from '@/lib/email/welcome';

export async function POST(request: Request) {
  const verified = await verifySignedInUserFromRequest(request);
  if (!verified) {
    return NextResponse.json({ synced: false, reason: 'auth_unavailable' }, { status: 200 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      isNewClientUser?: boolean;
      clientWelcomeEmailSent?: boolean;
      displayName?: string;
    };
    const email = (verified.email || '').trim().toLowerCase();
    const displayName =
      verified.name?.trim() ||
      body.displayName?.trim() ||
      email.split('@')[0] ||
      'Collector';
    const isAllowlisted = Boolean(email && getAllowlistedAdminEmails().includes(email));

    const { profile, isNewUser } = await upsertUserOnSignIn({
      uid: verified.uid,
      email,
      displayName,
      photoURL: verified.picture || null,
      allowlistedAdmin: isAllowlisted,
      claimRole:
        verified.claims?.role === 'owner' || verified.claims?.role === 'editor'
          ? (verified.claims.role as 'owner' | 'editor')
          : undefined,
    });

    const siteSettings = await getSiteSettings();
    const notif = siteSettings.notificationSettings;
    const isActualNewUser = isNewUser || body.isNewClientUser === true;
    const allowWelcomeEmail = notif?.emailUserWelcomeOnFirstSignIn !== false;
    const needsWelcomeEmail =
      allowWelcomeEmail &&
      Boolean(email) &&
      !profile.welcomeEmailSent &&
      (isActualNewUser || body.clientWelcomeEmailSent === false);

    if (
      notif?.fcmEnabled &&
      ((isActualNewUser && notif.notifyOnNewUser) || (!isActualNewUser && notif.notifyOnEveryLogin))
    ) {
      await sendAdminFcmPushNotification({
        title: isActualNewUser ? 'New Collector Joined RCA' : 'Collector Signed In',
        body: `${displayName} (${email})`,
        link: '/admin',
      }).catch(() => {});
    }

    let emailResult: { sent: boolean; status: string } | null = null;
    let finalProfile = profile;
    if (needsWelcomeEmail) {
      const originHeader = request.headers.get('origin');
      const siteUrl = (
        originHeader ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        'http://localhost:3000'
      ).replace(/\/$/, '');

      emailResult = await sendNewUserWelcomeEmail({
        toEmail: email,
        displayName,
        siteUrl,
      });

      const db = getAdminDb();
      if (db) {
        await db.collection('users').doc(verified.uid).set(
          {
            welcomeEmailSent: emailResult.sent,
            welcomeEmailStatus: emailResult.status,
          },
          { merge: true }
        );
        invalidateUserProfileCache(verified.uid);
        finalProfile = {
          ...profile,
          welcomeEmailSent: emailResult.sent,
          welcomeEmailStatus: emailResult.status,
        };
      } else {
        const updated = await upsertUserOnSignIn({
          uid: verified.uid,
          email,
          displayName,
          photoURL: verified.picture || null,
          allowlistedAdmin: isAllowlisted,
          welcomeEmailSent: emailResult.sent,
          welcomeEmailStatus: emailResult.status,
        });
        finalProfile = updated.profile;
      }
    }

    return NextResponse.json({
      synced: true,
      persistedToFirestore: isFirebaseAdminConfigured,
      isNewUser: isActualNewUser,
      welcomeEmail: emailResult,
      user: finalProfile,
    });
  } catch (err) {
    console.error('sync-user failed:', err);
    return NextResponse.json({ error: 'Unable to sync user' }, { status: 500 });
  }
}
