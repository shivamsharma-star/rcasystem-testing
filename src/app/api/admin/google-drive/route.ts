import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import {
  getGoogleDrivePublicStatus,
  resolveGoogleDriveCredentials,
  signDriveOAuthCookie,
  verifyDriveCredentials,
} from '@/lib/google/drive';
import { saveSavedGoogleDriveConfig } from '@/lib/firebase/repository';
import type { GoogleDriveRuntimeConfig } from '@/types/rca';

export async function GET(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
  const status = await getGoogleDrivePublicStatus(bearerToken, googleAccessToken);
  const url = new URL(request.url);
  const origin = (
    request.headers.get('origin') ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    url.origin
  ).replace(/\/$/, '');

  return NextResponse.json({
    status,
    redirectUri: `${origin}/api/admin/google-drive/callback`,
  });
}

export async function POST(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const action = String(body.action || '');

  try {
    if (action === 'save_service_account') {
      const clientEmail = String(body.clientEmail || '').trim();
      const privateKey = String(body.privateKey || '').replace(/\\n/g, '\n').trim();
      const folderId = String(body.folderId || '').trim();

      if (!clientEmail || !privateKey || !privateKey.includes('BEGIN')) {
        return NextResponse.json(
          { error: 'Valid Google Service Account email and PEM private key are required.' },
          { status: 400 }
        );
      }

      const verified = await verifyDriveCredentials({
        source: 'runtime',
        mode: 'service_account',
        clientEmail,
        privateKey,
        folderId: folderId || undefined,
      });

      const cfg: GoogleDriveRuntimeConfig = {
        mode: 'service_account',
        clientEmail,
        privateKey,
        folderId: folderId || undefined,
        connectedEmail: verified.emailAddress || clientEmail,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.email,
      };
      await saveSavedGoogleDriveConfig(cfg);
      const status = await getGoogleDrivePublicStatus(bearerToken);
      return NextResponse.json({
        ok: true,
        status,
        verified,
        runtimeConfig: cfg,
      });
    }

    if (action === 'save_oauth_tokens') {
      const clientId = String(
        body.clientId ||
          process.env.GOOGLE_DRIVE_CLIENT_ID ||
          process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
          ''
      ).trim();
      const clientSecret = String(
        body.clientSecret || process.env.GOOGLE_DRIVE_CLIENT_SECRET || ''
      ).trim();
      const refreshToken = String(body.refreshToken || '').trim();
      const folderId = String(body.folderId || '').trim();

      if (!clientId || !clientSecret || !refreshToken) {
        return NextResponse.json(
          { error: 'Client ID, Client Secret, and Refresh Token are required.' },
          { status: 400 }
        );
      }

      const verified = await verifyDriveCredentials({
        source: 'runtime',
        mode: 'oauth',
        clientId,
        clientSecret,
        refreshToken,
        folderId: folderId || undefined,
      });

      const cfg: GoogleDriveRuntimeConfig = {
        mode: 'oauth',
        clientId,
        clientSecret,
        refreshToken,
        connectedEmail: verified.emailAddress || actor.email,
        folderId: folderId || undefined,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.email,
      };
      await saveSavedGoogleDriveConfig(cfg);
      const status = await getGoogleDrivePublicStatus(bearerToken);
      return NextResponse.json({
        ok: true,
        status,
        verified,
        runtimeConfig: cfg,
      });
    }

    if (action === 'start_oauth') {
      const clientId = String(
        body.clientId ||
          process.env.GOOGLE_DRIVE_CLIENT_ID ||
          process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
          ''
      ).trim();
      const clientSecret = String(
        body.clientSecret || process.env.GOOGLE_DRIVE_CLIENT_SECRET || ''
      ).trim();
      const folderId = String(body.folderId || '').trim();

      if (!clientId || !clientSecret) {
        return NextResponse.json(
          {
            error:
              'Enter Google OAuth Client ID and Client Secret first to generate a permanent offline connection.',
          },
          { status: 400 }
        );
      }

      const url = new URL(request.url);
      const origin = (
        request.headers.get('origin') ||
        process.env.NEXT_PUBLIC_SITE_URL ||
        url.origin
      ).replace(/\/$/, '');
      const redirectUri = `${origin}/api/admin/google-drive/callback`;
      const state = crypto.randomBytes(18).toString('hex');

      const cookieValue = signDriveOAuthCookie({
        state,
        clientId,
        clientSecret,
        folderId,
        redirectUri,
        actorEmail: actor.email,
        exp: Date.now() + 10 * 60 * 1000,
      });

      const authParams = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'https://www.googleapis.com/auth/drive.file',
        access_type: 'offline',
        prompt: 'consent',
        include_granted_scopes: 'true',
        state,
      });

      const res = NextResponse.json({
        authUrl: `https://accounts.google.com/o/oauth2/v2/auth?${authParams.toString()}`,
        redirectUri,
      });
      res.cookies.set('rca_drive_oauth', cookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        secure: origin.startsWith('https://'),
        maxAge: 600,
        path: '/',
      });
      return res;
    }

    if (action === 'connect_from_signin') {
      const accessToken = String(
        body.accessToken || request.headers.get('x-google-drive-token') || ''
      ).trim();
      const folderId = String(body.folderId || '').trim();
      if (!accessToken) {
        return NextResponse.json({ error: 'Google Drive access token is required.' }, { status: 400 });
      }
      const existing = await resolveGoogleDriveCredentials(bearerToken);
      if (existing && (existing.source === 'env' || existing.mode === 'oauth' || existing.mode === 'service_account')) {
        const status = await getGoogleDrivePublicStatus(bearerToken, accessToken);
        return NextResponse.json({ ok: true, status, preservedPermanentConfig: true });
      }
      const verified = await verifyDriveCredentials({
        source: 'runtime',
        mode: 'session_token',
        accessToken,
        folderId: folderId || undefined,
        connectedEmail: String(body.connectedEmail || actor.email),
      });
      const cfg: GoogleDriveRuntimeConfig = {
        mode: 'session_token',
        accessToken,
        tokenExpiresAt: Date.now() + 55 * 60 * 1000,
        connectedEmail: verified.emailAddress || String(body.connectedEmail || actor.email),
        folderId: folderId || undefined,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.email,
      };
      await saveSavedGoogleDriveConfig(cfg);
      const status = await getGoogleDrivePublicStatus(bearerToken, accessToken);
      return NextResponse.json({ ok: true, status, verified });
    }

    if (action === 'test') {
      const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
      const creds = await resolveGoogleDriveCredentials(bearerToken, googleAccessToken);
      if (!creds) {
        return NextResponse.json(
          { error: 'Google Drive is not configured yet.' },
          { status: 404 }
        );
      }
      const verified = await verifyDriveCredentials(creds);
      const status = await getGoogleDrivePublicStatus(bearerToken, googleAccessToken);
      return NextResponse.json({ ok: true, status, verified });
    }

    if (action === 'disconnect') {
      await saveSavedGoogleDriveConfig(null);
      const status = await getGoogleDrivePublicStatus(bearerToken);
      return NextResponse.json({ ok: true, status });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Google Drive setup failed' },
      { status: 500 }
    );
  }
}
