import { NextResponse } from 'next/server';
import { verifyDriveCredentials, verifyDriveOAuthCookie } from '@/lib/google/drive';
import { saveSavedGoogleDriveConfig } from '@/lib/firebase/repository';
import type { GoogleDriveRuntimeConfig } from '@/types/rca';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  const baseAdminUrl = `${url.origin}/admin`;

  if (oauthError) {
    return NextResponse.redirect(
      `${baseAdminUrl}?drive_error=${encodeURIComponent(oauthError)}`
    );
  }

  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader.match(/(?:^|;\s*)rca_drive_oauth=([^;]+)/);
  const cookieData = verifyDriveOAuthCookie(match?.[1]);

  if (!code || !state || !cookieData || cookieData.state !== state) {
    return NextResponse.redirect(
      `${baseAdminUrl}?drive_error=${encodeURIComponent('OAuth session expired or invalid. Please try Connect Google Drive again.')}`
    );
  }

  try {
    const clientId = String(cookieData.clientId || '');
    const clientSecret = String(cookieData.clientSecret || '');
    const redirectUri = String(cookieData.redirectUri || `${url.origin}/api/admin/google-drive/callback`);
    const folderId = String(cookieData.folderId || '');
    const actorEmail = String(cookieData.actorEmail || '');

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      const errText = await tokenRes.text();
      return NextResponse.redirect(
        `${baseAdminUrl}?drive_error=${encodeURIComponent(`Token exchange failed: ${errText.slice(0, 140)}`)}`
      );
    }

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      refresh_token?: string;
    };

    if (!tokenJson.refresh_token) {
      return NextResponse.redirect(
        `${baseAdminUrl}?drive_error=${encodeURIComponent(
          'Google did not return an offline refresh_token. Revoke app access in Google Account > Security once and reconnect, or use Service Account credentials.'
        )}`
      );
    }

    const verified = await verifyDriveCredentials({
      source: 'runtime',
      mode: 'oauth',
      clientId,
      clientSecret,
      refreshToken: tokenJson.refresh_token,
      folderId: folderId || undefined,
    });

    const cfg: GoogleDriveRuntimeConfig = {
      mode: 'oauth',
      clientId,
      clientSecret,
      refreshToken: tokenJson.refresh_token,
      connectedEmail: verified.emailAddress || actorEmail,
      folderId: folderId || undefined,
      updatedAt: new Date().toISOString(),
      updatedBy: actorEmail,
    };

    await saveSavedGoogleDriveConfig(cfg);

    const res = NextResponse.redirect(`${baseAdminUrl}?drive_connected=1`);
    res.cookies.delete('rca_drive_oauth');
    return res;
  } catch (err: unknown) {
    return NextResponse.redirect(
      `${baseAdminUrl}?drive_error=${encodeURIComponent(
        err instanceof Error ? err.message : 'Google Drive callback error'
      )}`
    );
  }
}
