'use client';

import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithCredential,
  signOut,
  type Auth,
  type UserCredential,
} from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const isFirebaseClientConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.authDomain
);

const rawGoogleClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').trim();
export const googleClientId = rawGoogleClientId.endsWith('.apps.googleusercontent.com')
  ? rawGoogleClientId
  : '';
export const isGoogleClientIdInvalid = Boolean(rawGoogleClientId && !googleClientId);

const DRIVE_TOKEN_KEY = 'rca_google_drive_access_token';
const DRIVE_TOKEN_EXP_KEY = 'rca_google_drive_token_exp';

export function setStoredGoogleDriveToken(accessToken: string | null | undefined, expiresInSec = 3300): void {
  if (typeof window === 'undefined') return;
  if (!accessToken) return;
  try {
    const exp = Date.now() + expiresInSec * 1000;
    window.localStorage.setItem(DRIVE_TOKEN_KEY, accessToken);
    window.localStorage.setItem(DRIVE_TOKEN_EXP_KEY, String(exp));
  } catch {}
}

export function getStoredGoogleDriveToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const token = window.localStorage.getItem(DRIVE_TOKEN_KEY);
    const exp = Number(window.localStorage.getItem(DRIVE_TOKEN_EXP_KEY) || 0);
    if (!token) return null;
    if (exp && Date.now() > exp) {
      window.localStorage.removeItem(DRIVE_TOKEN_KEY);
      window.localStorage.removeItem(DRIVE_TOKEN_EXP_KEY);
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function clearStoredGoogleDriveToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DRIVE_TOKEN_KEY);
    window.localStorage.removeItem(DRIVE_TOKEN_EXP_KEY);
  } catch {}
}

let appInstance: FirebaseApp | null = null;
let appCheckInitialized = false;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseClientConfigured) return null;
  if (!appInstance) {
    appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }
  if (
    typeof window !== 'undefined' &&
    !appCheckInitialized &&
    process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY
  ) {
    try {
      initializeAppCheck(appInstance, {
        provider: new ReCaptchaV3Provider(process.env.NEXT_PUBLIC_FIREBASE_APP_CHECK_SITE_KEY),
        isTokenAutoRefreshEnabled: true,
      });
      appCheckInitialized = true;
    } catch {
      // Ignore duplicate initialization in dev hot-reload
    }
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth | null {
  const app = getFirebaseApp();
  return app ? getAuth(app) : null;
}

export function getFirebaseDb(): Firestore | null {
  const app = getFirebaseApp();
  return app ? getFirestore(app) : null;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export const googleAdminDriveProvider = new GoogleAuthProvider();
googleAdminDriveProvider.addScope('https://www.googleapis.com/auth/drive.file');
googleAdminDriveProvider.setCustomParameters({
  prompt: 'select_account',
  include_granted_scopes: 'true',
});

export async function signInWithGoogle(includeDriveScope = false): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth is not configured yet. Add NEXT_PUBLIC_FIREBASE_* keys to .env.local.');
  }
  const provider = includeDriveScope ? googleAdminDriveProvider : googleProvider;
  try {
    const result = await signInWithPopup(auth, provider);
    if (includeDriveScope) {
      const oauthCred = GoogleAuthProvider.credentialFromResult(result);
      if (oauthCred?.accessToken) {
        setStoredGoogleDriveToken(oauthCred.accessToken);
      }
    }
    return result;
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/popup-blocked') {
      await signInWithRedirect(auth, provider);
      throw err;
    }
    throw err;
  }
}

export async function signInWithGoogleOneTapToken(idToken: string): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error('Firebase Auth is not configured yet.');
  }
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export async function signOutUser(): Promise<void> {
  clearStoredGoogleDriveToken();
  const auth = getFirebaseAuth();
  if (auth) {
    await signOut(auth);
  }
}

/**
 * Uploads customer images exclusively to Google Drive via `/api/media/upload`
 * and returns the hosted Google Drive URL (never base64, never Firebase Storage).
 */
export async function uploadImageToGoogleDrive(
  file: File,
  folder: 'customer-uploads' | 'catalogue' | 'journal' | 'hero-media',
  authHeaders: Record<string, string>
): Promise<string> {
  const form = new FormData();
  form.append('file', file);
  form.append('folder', folder);

  const res = await fetch('/api/media/upload', {
    method: 'POST',
    headers: authHeaders,
    body: form,
  });

  const json = (await res.json()) as { url?: string; error?: string };
  if (!res.ok || !json.url) {
    throw new Error(json.error || 'Google Drive upload failed.');
  }
  return json.url;
}
