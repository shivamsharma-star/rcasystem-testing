import crypto from 'crypto';
import { NextResponse } from 'next/server';
import {
  verifySignedInUserFromRequest,
  verifyStaffFromRequest,
  type VerifiedActor,
} from '@/lib/firebase/admin';

function resolveAllowedOrigin(request?: Request): string {
  const rawAllowed = process.env.EMAIL_API_ALLOWED_ORIGINS?.trim();
  if (!rawAllowed || rawAllowed === '*') {
    return '*';
  }
  const origins = rawAllowed
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const reqOrigin = request?.headers.get('origin')?.trim();
  if (reqOrigin && origins.includes(reqOrigin)) {
    return reqOrigin;
  }
  return origins[0] || '*';
}

export function getEmailCorsHeaders(request?: Request): Record<string, string> {
  const origin = resolveAllowedOrigin(request);
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
    'Access-Control-Max-Age': '86400',
    ...(origin !== '*' ? { Vary: 'Origin' } : {}),
  };
}

export function emailJsonResponse(
  body: unknown,
  request: Request,
  init?: { status?: number }
): NextResponse {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: getEmailCorsHeaders(request),
  });
}

export function emailOptionsResponse(request: Request): NextResponse {
  return new NextResponse(null, {
    status: 204,
    headers: getEmailCorsHeaders(request),
  });
}

function safeEqualSecret(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isValidMailApiKey(request: Request): boolean {
  const configuredKey = process.env.MAIL_API_KEY?.trim();
  if (!configuredKey) return false;

  const headerKey = request.headers.get('x-api-key')?.trim();
  if (headerKey && safeEqualSecret(headerKey, configuredKey)) {
    return true;
  }

  const authHeader = request.headers.get('authorization')?.trim();
  if (authHeader?.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer && safeEqualSecret(bearer, configuredKey)) {
      return true;
    }
  }

  return false;
}

export interface EmailAuthResult {
  authorized: boolean;
  mode: 'api_key' | 'staff' | 'user' | 'none';
  actor?: VerifiedActor | null;
  userEmail?: string;
}

/**
 * Authorizes an email API request via:
 * 1) Shared server/app API key (`x-api-key` or `Authorization: Bearer <MAIL_API_KEY>`),
 * 2) Verified Firebase staff/admin ID token, or
 * 3) Optionally any verified signed-in Firebase user ID token (when `allowSignedInUser` is true).
 */
export async function authorizeEmailRequest(
  request: Request,
  options?: { allowSignedInUser?: boolean }
): Promise<EmailAuthResult> {
  if (isValidMailApiKey(request)) {
    return { authorized: true, mode: 'api_key' };
  }

  const staff = await verifyStaffFromRequest(request);
  if (staff) {
    return { authorized: true, mode: 'staff', actor: staff, userEmail: staff.email };
  }

  if (options?.allowSignedInUser) {
    const user = await verifySignedInUserFromRequest(request);
    if (user) {
      return {
        authorized: true,
        mode: 'user',
        userEmail: user.email?.trim().toLowerCase(),
      };
    }
  }

  return { authorized: false, mode: 'none' };
}
