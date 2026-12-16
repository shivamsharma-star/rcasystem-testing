import { getMessaging } from 'firebase-admin/messaging';
import { getAllowlistedAdminEmails, getFirebaseAdminApp } from '@/lib/firebase/admin';
import { getSiteSettings, listUsers } from '@/lib/firebase/repository';

export async function sendAdminFcmPushNotification(params: {
  title: string;
  body: string;
  link?: string;
}): Promise<{ sent: number; failed: number; skipped?: string }> {
  try {
    const app = getFirebaseAdminApp();
    if (!app) {
      return { sent: 0, failed: 0, skipped: 'firebase_admin_not_configured' };
    }

    const settings = await getSiteSettings();
    if (!settings.notificationSettings?.fcmEnabled) {
      return { sent: 0, failed: 0, skipped: 'fcm_disabled_by_admin' };
    }

    const users = await listUsers();
    const allowlisted = new Set(getAllowlistedAdminEmails());
    const tokenSet = new Set<string>();

    for (const user of users) {
      const isAdminUser =
        Boolean(user.isAdmin) ||
        user.role === 'owner' ||
        user.role === 'editor' ||
        (user.email && allowlisted.has(user.email.toLowerCase()));
      if (!isAdminUser) continue;
      for (const token of user.fcmTokens || []) {
        if (typeof token === 'string' && token.trim().length > 10) {
          tokenSet.add(token.trim());
        }
      }
    }

    const tokens = Array.from(tokenSet);
    if (tokens.length === 0) {
      return { sent: 0, failed: 0, skipped: 'no_admin_fcm_tokens' };
    }

    const messaging = getMessaging(app);
    const response = await messaging.sendEachForMulticast({
      tokens,
      notification: {
        title: params.title,
        body: params.body,
      },
      data: {
        link: params.link || '/admin',
      },
      webpush: {
        fcmOptions: {
          link: params.link || '/admin',
        },
      },
    });

    return {
      sent: response.successCount,
      failed: response.failureCount,
    };
  } catch (err) {
    console.warn('[FCM] Admin push skipped/failed:', err);
    return { sent: 0, failed: 0, skipped: 'push_error' };
  }
}
