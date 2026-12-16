'use client';

import { getMessaging, getToken, isSupported } from 'firebase/messaging';
import { getFirebaseApp } from './client';

export async function requestAndGetAdminFcmToken(): Promise<string> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    throw new Error('Browser notifications are not supported on this device.');
  }

  const supported = await isSupported().catch(() => false);
  if (!supported) {
    throw new Error('Firebase Cloud Messaging is not supported in this browser context.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Notification permission denied. Please allow notifications in browser settings.');
  }

  const app = getFirebaseApp();
  if (!app) {
    throw new Error('Firebase Client SDK is not configured.');
  }

  let registration: ServiceWorkerRegistration | undefined;
  if ('serviceWorker' in navigator) {
    registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  }

  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
  if (!vapidKey) {
    throw new Error(
      'NEXT_PUBLIC_FIREBASE_VAPID_KEY is missing in .env.local (Firebase Console → Cloud Messaging → Web Push certificates).'
    );
  }

  const messaging = getMessaging(app);
  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) {
    throw new Error('Unable to obtain FCM registration token.');
  }
  return token;
}
