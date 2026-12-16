import crypto from 'crypto';
import type { GoogleDriveRuntimeConfig } from '@/types/rca';
import { getSavedGoogleDriveConfig } from '@/lib/firebase/repository';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

let cachedRuntimeCreds: { creds: ResolvedDriveCredentials | null; expiresAt: number } | null = null;
const cachedAccessTokens = new Map<string, { token: string; expiresAt: number }>();

export function invalidateDriveTokenCache(): void {
  cachedRuntimeCreds = null;
  cachedAccessTokens.clear();
}

function getOAuthCookieSecret(): string {
  return (
    process.env.GOOGLE_DRIVE_CLIENT_SECRET ||
    process.env.FIREBASE_ADMIN_PRIVATE_KEY ||
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    'rca-drive-setup-secret'
  );
}

export function signDriveOAuthCookie(payload: Record<string, unknown>): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getOAuthCookieSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyDriveOAuthCookie(
  raw: string | undefined
): Record<string, unknown> | null {
  if (!raw || !raw.includes('.')) return null;
  const [encoded, sig] = raw.split('.');
  if (!encoded || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getOAuthCookieSecret())
    .update(encoded)
    .digest('base64url');
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    const exp = Number(data.exp || 0);
    if (!exp || Date.now() > exp) return null;
    return data;
  } catch {
    return null;
  }
}

export interface ResolvedDriveCredentials {
  source: 'env' | 'runtime' | 'session';
  mode: 'oauth' | 'service_account' | 'session_token';
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  accessToken?: string;
  clientEmail?: string;
  privateKey?: string;
  folderId?: string;
  connectedEmail?: string;
}

export interface GoogleDrivePublicStatus {
  configured: boolean;
  mode: 'env_oauth' | 'env_service_account' | 'oauth' | 'service_account' | 'session_token' | 'none';
  folderId: string;
  clientEmail: string;
  connectedEmail: string;
  defaultClientId: string;
}

export function isGoogleDriveConfigured(): boolean {
  const hasOAuth = Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
      process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
      process.env.GOOGLE_DRIVE_REFRESH_TOKEN
  );
  const hasServiceAccount = Boolean(
    process.env.GOOGLE_DRIVE_CLIENT_EMAIL && process.env.GOOGLE_DRIVE_PRIVATE_KEY
  );
  return hasOAuth || hasServiceAccount;
}

function resolveEnvCredentials(): ResolvedDriveCredentials | null {
  if (
    process.env.GOOGLE_DRIVE_CLIENT_ID &&
    process.env.GOOGLE_DRIVE_CLIENT_SECRET &&
    process.env.GOOGLE_DRIVE_REFRESH_TOKEN
  ) {
    return {
      source: 'env',
      mode: 'oauth',
      clientId: process.env.GOOGLE_DRIVE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_DRIVE_CLIENT_SECRET,
      refreshToken: process.env.GOOGLE_DRIVE_REFRESH_TOKEN,
      folderId: process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
    };
  }
  if (process.env.GOOGLE_DRIVE_CLIENT_EMAIL && process.env.GOOGLE_DRIVE_PRIVATE_KEY) {
    return {
      source: 'env',
      mode: 'service_account',
      clientEmail: process.env.GOOGLE_DRIVE_CLIENT_EMAIL,
      privateKey: process.env.GOOGLE_DRIVE_PRIVATE_KEY,
      folderId: process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
    };
  }
  return null;
}

function runtimeToResolved(cfg: GoogleDriveRuntimeConfig | null): ResolvedDriveCredentials | null {
  if (!cfg) return null;
  if (cfg.mode === 'oauth' && cfg.clientId && cfg.clientSecret && cfg.refreshToken) {
    return {
      source: 'runtime',
      mode: 'oauth',
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      refreshToken: cfg.refreshToken,
      folderId: cfg.folderId?.trim() || process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
      connectedEmail: cfg.connectedEmail,
    };
  }
  if (cfg.mode === 'service_account' && cfg.clientEmail && cfg.privateKey) {
    return {
      source: 'runtime',
      mode: 'service_account',
      clientEmail: cfg.clientEmail,
      privateKey: cfg.privateKey,
      folderId: cfg.folderId?.trim() || process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
      connectedEmail: cfg.clientEmail,
    };
  }
  if (
    cfg.mode === 'session_token' &&
    cfg.accessToken &&
    (!cfg.tokenExpiresAt || Date.now() < cfg.tokenExpiresAt)
  ) {
    return {
      source: 'runtime',
      mode: 'session_token',
      accessToken: cfg.accessToken,
      folderId: cfg.folderId?.trim() || process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
      connectedEmail: cfg.connectedEmail,
    };
  }
  return null;
}

export async function resolveGoogleDriveCredentials(
  bearerToken?: string,
  googleAccessToken?: string
): Promise<ResolvedDriveCredentials | null> {
  const fromEnv = resolveEnvCredentials();
  if (fromEnv) return fromEnv;

  if (!bearerToken && !googleAccessToken && cachedRuntimeCreds && Date.now() < cachedRuntimeCreds.expiresAt) {
    return cachedRuntimeCreds.creds;
  }

  const saved = await getSavedGoogleDriveConfig(bearerToken);
  const fromRuntime = runtimeToResolved(saved);
  if (fromRuntime) {
    if (!bearerToken && !googleAccessToken) {
      cachedRuntimeCreds = { creds: fromRuntime, expiresAt: Date.now() + 60_000 };
    }
    return fromRuntime;
  }
  if (googleAccessToken?.trim()) {
    return {
      source: 'session',
      mode: 'session_token',
      accessToken: googleAccessToken.trim(),
      folderId: process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || undefined,
    };
  }
  if (!bearerToken && !googleAccessToken) {
    cachedRuntimeCreds = { creds: null, expiresAt: Date.now() + 15_000 };
  }
  return null;
}

export async function isGoogleDriveConfiguredAsync(
  bearerToken?: string,
  googleAccessToken?: string
): Promise<boolean> {
  return Boolean(await resolveGoogleDriveCredentials(bearerToken, googleAccessToken));
}

export async function getGoogleDrivePublicStatus(
  bearerToken?: string,
  googleAccessToken?: string
): Promise<GoogleDrivePublicStatus> {
  const creds = await resolveGoogleDriveCredentials(bearerToken, googleAccessToken);
  const defaultClientId =
    process.env.GOOGLE_DRIVE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';

  if (!creds) {
    return {
      configured: false,
      mode: 'none',
      folderId: process.env.GOOGLE_DRIVE_FOLDER_ID?.trim() || '',
      clientEmail: '',
      connectedEmail: '',
      defaultClientId,
    };
  }

  let mode: GoogleDrivePublicStatus['mode'] = 'oauth';
  if (creds.source === 'env') {
    mode = creds.mode === 'oauth' ? 'env_oauth' : 'env_service_account';
  } else {
    mode = creds.mode;
  }

  return {
    configured: true,
    mode,
    folderId: creds.folderId || '',
    clientEmail: creds.clientEmail || '',
    connectedEmail: creds.connectedEmail || creds.clientEmail || 'Google Sign-In Connected',
    defaultClientId,
  };
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function getAccessTokenFromOAuth(creds: ResolvedDriveCredentials): Promise<{
  accessToken: string;
  expiresInSec: number;
}> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: creds.clientId || '',
      client_secret: creds.clientSecret || '',
      refresh_token: creds.refreshToken || '',
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    throw new Error(`Google Drive OAuth token error (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { access_token: string; expires_in?: number };
  return { accessToken: json.access_token, expiresInSec: json.expires_in ?? 3600 };
}

async function getAccessTokenFromServiceAccount(creds: ResolvedDriveCredentials): Promise<{
  accessToken: string;
  expiresInSec: number;
}> {
  const email = creds.clientEmail || '';
  const privateKey = (creds.privateKey || '').replace(/\\n/g, '\n');
  const now = Math.floor(Date.now() / 1000);

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(
    JSON.stringify({
      iss: email,
      scope: DRIVE_SCOPE,
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    })
  );

  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = base64Url(signer.sign(privateKey));
  const jwt = `${header}.${claim}.${signature}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!res.ok) {
    throw new Error(`Google Drive Service Account token error (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { access_token: string; expires_in?: number };
  return { accessToken: json.access_token, expiresInSec: json.expires_in ?? 3600 };
}

export async function getDriveAccessToken(
  creds: ResolvedDriveCredentials
): Promise<string> {
  if (creds.mode === 'session_token' && creds.accessToken) {
    return creds.accessToken;
  }

  const cacheKey =
    creds.mode === 'oauth'
      ? `oauth:${creds.clientId}:${creds.refreshToken?.slice(-12)}`
      : `sa:${creds.clientEmail}`;
  const cached = cachedAccessTokens.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.token;
  }

  const result =
    creds.mode === 'oauth'
      ? await getAccessTokenFromOAuth(creds)
      : await getAccessTokenFromServiceAccount(creds);

  const ttlMs = Math.max(60, result.expiresInSec - 120) * 1000;
  cachedAccessTokens.set(cacheKey, {
    token: result.accessToken,
    expiresAt: Date.now() + ttlMs,
  });
  return result.accessToken;
}

export async function verifyDriveCredentials(
  creds: ResolvedDriveCredentials
): Promise<{ emailAddress: string; displayName: string }> {
  const token = await getDriveAccessToken(creds);
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName)',
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    return {
      emailAddress: creds.connectedEmail || creds.clientEmail || 'Google Drive Connected',
      displayName: 'Google Drive',
    };
  }
  const json = (await res.json()) as {
    user?: { emailAddress?: string; displayName?: string };
  };
  return {
    emailAddress: json.user?.emailAddress || creds.clientEmail || 'Connected',
    displayName: json.user?.displayName || 'Google Drive',
  };
}

export interface DriveUploadResult {
  driveFileId: string;
  url: string;
  streamUrl: string;
  webViewLink: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
}

export async function uploadFileToGoogleDrive(params: {
  buffer: Buffer;
  filename: string;
  mimeType: string;
  bearerToken?: string;
  googleAccessToken?: string;
}): Promise<DriveUploadResult> {
  const creds = await resolveGoogleDriveCredentials(params.bearerToken, params.googleAccessToken);
  if (!creds) {
    throw new Error(
      'Google Drive is not connected yet. Sign in with Google (granting Drive access) or configure Google Drive in Admin.'
    );
  }
  const token = await getDriveAccessToken(creds);
  const folderId = creds.folderId?.trim();

  const metadata = {
    name: params.filename,
    ...(folderId ? { parents: [folderId] } : {}),
  };

  const boundary = `rca_drive_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const metaPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(
      metadata
    )}\r\n`
  );
  const mediaHeader = Buffer.from(
    `--${boundary}\r\nContent-Type: ${params.mimeType}\r\n\r\n`
  );
  const closing = Buffer.from(`\r\n--${boundary}--`);
  const body = Buffer.concat([metaPart, mediaHeader, params.buffer, closing]);

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,mimeType,size,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body,
    }
  );

  if (!uploadRes.ok) {
    throw new Error(`Google Drive upload failed (${uploadRes.status}): ${await uploadRes.text()}`);
  }

  const fileData = (await uploadRes.json()) as {
    id: string;
    name: string;
    mimeType: string;
    size?: string;
    webViewLink?: string;
  };

  // Grant public read access so the gallery & video players can display the asset
  const permRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileData.id}/permissions?supportsAllDrives=true`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    }
  );
  if (!permRes.ok) {
    console.warn('Google Drive permission warning:', await permRes.text());
  }

  const proxyUrl = `/api/media/drive/${fileData.id}`;

  return {
    driveFileId: fileData.id,
    url: proxyUrl,
    streamUrl: proxyUrl,
    webViewLink: fileData.webViewLink || `https://drive.google.com/file/d/${fileData.id}/view`,
    name: fileData.name,
    mimeType: fileData.mimeType || params.mimeType,
    sizeBytes: Number(fileData.size || params.buffer.length),
  };
}

export async function deleteFileFromGoogleDrive(params: {
  driveFileId: string;
  bearerToken?: string;
  googleAccessToken?: string;
}): Promise<{ deleted: boolean; notFound?: boolean }> {
  const fileId = params.driveFileId.trim();
  if (!fileId) {
    return { deleted: false, notFound: true };
  }

  const creds = await resolveGoogleDriveCredentials(params.bearerToken, params.googleAccessToken);
  if (!creds) {
    throw new Error(
      'Google Drive is not connected yet. Sign in with Google (granting Drive access) or connect Google Drive in Admin.'
    );
  }
  const token = await getDriveAccessToken(creds);

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?supportsAllDrives=true`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (res.status === 404) {
    return { deleted: false, notFound: true };
  }

  if (!res.ok && res.status !== 204) {
    throw new Error(`Google Drive delete failed (${res.status}): ${await res.text()}`);
  }

  return { deleted: true };
}
