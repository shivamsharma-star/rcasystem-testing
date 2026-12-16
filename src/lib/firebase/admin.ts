import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import fs from 'fs';
import path from 'path';
import type { StaffRole } from '@/types/rca';

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
const webApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || '';

export const isFirebaseAdminConfigured = Boolean(projectId && clientEmail && privateKey);

let adminApp: App | null = null;
let adminDbInstance: Firestore | null = null;

export function getFirebaseAdminApp(): App | null {
  if (!isFirebaseAdminConfigured) return null;
  if (!adminApp) {
    adminApp = getApps().length
      ? getApp()
      : initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
          storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
        });
  }
  return adminApp;
}

export function getAdminDb(): Firestore | null {
  const app = getFirebaseAdminApp();
  if (!app) return null;
  if (!adminDbInstance) {
    adminDbInstance = getFirestore(app);
    try {
      adminDbInstance.settings({ ignoreUndefinedProperties: true });
    } catch {
      // Ignore if Firestore instance was already initialized in hot-reload
    }
  }
  return adminDbInstance;
}

export function getAdminAuth(): Auth | null {
  const app = getFirebaseAdminApp();
  return app ? getAuth(app) : null;
}

export function getAllowlistedAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS || 'richa.chandrawanshi.arts@gmail.com';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function resolveRoleFromClaimsAndEmail(
  claims: Record<string, unknown> | undefined,
  email: string | undefined | null
): StaffRole {
  const claimRole = claims?.role;
  if (claimRole === 'owner' || claimRole === 'editor') {
    return claimRole;
  }
  if (email && getAllowlistedAdminEmails().includes(email.toLowerCase())) {
    return 'owner';
  }
  return 'customer';
}

export interface VerifiedActor {
  uid: string;
  email: string;
  name?: string;
  picture?: string;
  role: StaffRole;
  isPreviewMode?: boolean;
}

/**
 * Cryptographically verifies a Firebase ID Token via Google's Identity Toolkit REST API
 * when Firebase Admin Service Account keys aren't configured in .env.local.
 */
export async function verifyIdTokenWithProjectRest(token: string): Promise<{
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  claims?: Record<string, unknown>;
} | null> {
  if (!webApiKey || !token) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${webApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      users?: {
        localId: string;
        email?: string;
        displayName?: string;
        photoUrl?: string;
        customAttributes?: string;
      }[];
    };
    const u = json.users?.[0];
    if (!u) return null;
    let claims: Record<string, unknown> | undefined;
    if (u.customAttributes) {
      try {
        claims = JSON.parse(u.customAttributes) as Record<string, unknown>;
      } catch {}
    }
    return {
      uid: u.localId,
      email: u.email,
      name: u.displayName,
      picture: u.photoUrl,
      claims,
    };
  } catch {
    return null;
  }
}

/**
 * Checks Firestore users/{uid}.isAdmin via Firestore REST API using the user's own verified Bearer token.
 */
async function readUserAdminViaFirestoreRest(
  uid: string,
  bearerToken: string
): Promise<{ isAdmin: boolean; role: StaffRole } | null> {
  if (!projectId || !bearerToken) return null;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${uid}`,
      {
        headers: { Authorization: `Bearer ${bearerToken}` },
      }
    );
    if (!res.ok) return null;
    const doc = (await res.json()) as {
      fields?: {
        isAdmin?: { booleanValue?: boolean };
        role?: { stringValue?: string };
      };
    };
    const isAdmin = doc.fields?.isAdmin?.booleanValue === true;
    const role: StaffRole = isAdmin ? 'owner' : 'customer';
    return { isAdmin, role };
  } catch {
    return null;
  }
}

export async function resolveUserAccess(
  decoded: { uid: string; email?: string; role?: unknown },
  bearerToken?: string
): Promise<{ isAdmin: boolean; role: StaffRole }> {
  const claimRole = resolveRoleFromClaimsAndEmail(decoded, decoded.email);
  if (claimRole === 'owner' || claimRole === 'editor') {
    return { isAdmin: true, role: claimRole };
  }

  const db = getAdminDb();
  if (db) {
    try {
      const snap = await db.collection('users').doc(decoded.uid).get();
      if (snap.exists) {
        const data = snap.data() as { isAdmin?: boolean; role?: StaffRole };
        if (data?.isAdmin === true) {
          return {
            isAdmin: true,
            role: 'owner',
          };
        }
      }
    } catch {
      // Ignore Firestore lookup error
    }
  } else {
    if (bearerToken) {
      const restAccess = await readUserAdminViaFirestoreRest(decoded.uid, bearerToken);
      if (restAccess?.isAdmin) return restAccess;
    }
    try {
      const localPath = path.join(process.cwd(), '.rca-local-store.json');
      if (fs.existsSync(localPath)) {
        const parsed = JSON.parse(fs.readFileSync(localPath, 'utf8')) as {
          users?: { uid: string; email?: string; isAdmin?: boolean; role?: StaffRole }[];
        };
        const match = parsed.users?.find(
          (u) => u.uid === decoded.uid || (decoded.email && u.email?.toLowerCase() === decoded.email.toLowerCase())
        );
        if (match?.isAdmin) {
          return { isAdmin: true, role: 'owner' };
        }
      }
    } catch {
      // Ignore local store read error
    }
  }

  return { isAdmin: false, role: 'customer' };
}

export async function verifySignedInUserFromRequest(
  request: Request
): Promise<{
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  claims?: Record<string, unknown>;
  token?: string;
} | null> {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

  const adminAuth = getAdminAuth();
  if (adminAuth && token) {
    try {
      const decoded = await adminAuth.verifyIdToken(token);
      return {
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name,
        picture: decoded.picture,
        claims: decoded,
        token,
      };
    } catch {
      return null;
    }
  }

  if (token && webApiKey) {
    const verified = await verifyIdTokenWithProjectRest(token);
    if (verified) return { ...verified, token };
  }

  // Local unconfigured preview mode ONLY when Firebase Client & Admin are not configured
  const host = request.headers.get('host') || '';
  const isLocalhost =
    host.startsWith('localhost:') ||
    host.startsWith('127.0.0.1:') ||
    host === 'localhost' ||
    host === '127.0.0.1';
  if (!isFirebaseAdminConfigured && !webApiKey && (process.env.NODE_ENV !== 'production' || isLocalhost)) {
    const previewUser =
      request.headers.get('x-rca-preview-user') || request.headers.get('x-rca-preview-staff');
    if (previewUser) {
      return {
        uid: previewUser,
        email: previewUser.includes('@') ? previewUser : 'collector@rca.local',
      };
    }
  }

  return null;
}

export async function verifyStaffFromRequest(request: Request): Promise<VerifiedActor | null> {
  const verified = await verifySignedInUserFromRequest(request);
  if (verified) {
    const access = await resolveUserAccess(
      { uid: verified.uid, email: verified.email, role: verified.claims?.role },
      verified.token
    );
    if (access.isAdmin) {
      return {
        uid: verified.uid,
        email: verified.email || 'staff@rca.studio',
        name: verified.name,
        role: access.role,
      };
    }
    return null;
  }

  // Local unconfigured preview mode
  const host = request.headers.get('host') || '';
  const isLocalhost =
    host.startsWith('localhost:') ||
    host.startsWith('127.0.0.1:') ||
    host === 'localhost' ||
    host === '127.0.0.1';
  if (!isFirebaseAdminConfigured && !webApiKey && (process.env.NODE_ENV !== 'production' || isLocalhost)) {
    const previewEmail = request.headers.get('x-rca-preview-staff');
    if (previewEmail) {
      return {
        uid: 'local-preview-owner',
        email: previewEmail,
        name: 'Studio Preview Owner',
        role: 'owner',
        isPreviewMode: true,
      };
    }
  }

  return null;
}

export async function verifyOptionalCustomerFromRequest(
  request: Request
): Promise<{ uid: string; email?: string } | null> {
  return verifySignedInUserFromRequest(request);
}
