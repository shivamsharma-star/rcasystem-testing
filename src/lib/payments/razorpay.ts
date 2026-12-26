import crypto from 'crypto';
import type { PaymentPurpose } from '@/types/rca';
import { getSavedRazorpayConfig } from '@/lib/firebase/repository';

const envKeyId = (process.env.RAZORPAY_KEY_ID || '').trim();
const envKeySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
const envWebhookSecret = (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();

export const isRazorpayConfigured = Boolean(envKeyId && envKeySecret);

export interface ResolvedRazorpayCredentials {
  keyId: string;
  keySecret: string;
  webhookSecret: string;
  mode: 'test' | 'live' | null;
  enabled: boolean;
  configured: boolean;
  source: 'firebase' | 'env' | 'none';
  updatedAt?: string;
  updatedBy?: string;
}

export function detectRazorpayMode(keyId: string): 'test' | 'live' | null {
  const clean = (keyId || '').trim();
  if (clean.startsWith('rzp_live_')) return 'live';
  if (clean.startsWith('rzp_test_')) return 'test';
  return null;
}

export function maskSecret(value?: string | null): string {
  const clean = (value || '').trim();
  if (!clean) return '';
  if (clean.length <= 6) return '••••••';
  return `${'•'.repeat(Math.min(10, clean.length - 4))}${clean.slice(-4)}`;
}

/**
 * Resolves Razorpay credentials dynamically at runtime:
 * 1. Staff-only Firebase Firestore `integrations/razorpay` (takes precedence so keys can be updated without redeploys)
 * 2. Environment variables (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`)
 */
export async function resolveRazorpayCredentials(
  bearerToken?: string
): Promise<ResolvedRazorpayCredentials> {
  try {
    const saved = await getSavedRazorpayConfig(bearerToken);
    if (saved && saved.keyId?.trim() && saved.keySecret?.trim()) {
      const enabled = saved.enabled !== false;
      return {
        keyId: saved.keyId.trim(),
        keySecret: saved.keySecret.trim(),
        webhookSecret: (saved.webhookSecret || envWebhookSecret || '').trim(),
        mode: saved.mode || detectRazorpayMode(saved.keyId) || 'test',
        enabled,
        configured: enabled,
        source: 'firebase',
        updatedAt: saved.updatedAt,
        updatedBy: saved.updatedBy,
      };
    }
  } catch {
    // Fall back safely to environment variables
  }

  if (envKeyId && envKeySecret) {
    return {
      keyId: envKeyId,
      keySecret: envKeySecret,
      webhookSecret: envWebhookSecret,
      mode: detectRazorpayMode(envKeyId) || 'test',
      enabled: true,
      configured: true,
      source: 'env',
    };
  }

  return {
    keyId: '',
    keySecret: '',
    webhookSecret: envWebhookSecret,
    mode: null,
    enabled: false,
    configured: false,
    source: 'none',
  };
}

export async function isRazorpayConfiguredAsync(bearerToken?: string): Promise<boolean> {
  const creds = await resolveRazorpayCredentials(bearerToken);
  return creds.configured;
}

export function getRazorpayPublicKeyId(): string {
  return process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || envKeyId || '';
}

export async function getRazorpayPublicKeyIdAsync(bearerToken?: string): Promise<string> {
  const creds = await resolveRazorpayCredentials(bearerToken);
  if (creds.configured && creds.keyId) return creds.keyId;
  return getRazorpayPublicKeyId();
}

function basicAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

export async function testRazorpayCredentials(creds: {
  keyId: string;
  keySecret: string;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const cleanId = creds.keyId.trim();
  const cleanSecret = creds.keySecret.trim();
  if (!cleanId || !cleanSecret) {
    return { ok: false, error: 'Razorpay Key ID and Key Secret are required.' };
  }
  try {
    const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      method: 'GET',
      headers: { Authorization: basicAuthHeader(cleanId, cleanSecret) },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return { ok: true, status: res.status };
    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        error: 'Invalid Razorpay Key ID or Key Secret (401 Unauthorized).',
      };
    }
    const text = await res.text().catch(() => '');
    return { ok: false, status: res.status, error: `Razorpay API returned ${res.status}: ${text}` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to reach Razorpay API.',
    };
  }
}

export async function createRazorpayOrder(params: {
  orderId: string;
  orderRef: string;
  paymentId: string;
  purpose: PaymentPurpose;
  amountInr: number;
  credentials?: Pick<ResolvedRazorpayCredentials, 'keyId' | 'keySecret' | 'configured'>;
}): Promise<{ id: string } | null> {
  const creds = params.credentials || (await resolveRazorpayCredentials());
  if (!creds.configured || !creds.keyId || !creds.keySecret) return null;
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(creds.keyId, creds.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountInr * 100),
      currency: 'INR',
      receipt: `${params.orderRef}-${params.paymentId.slice(-6)}`,
      notes: {
        orderId: params.orderId,
        orderRef: params.orderRef,
        paymentId: params.paymentId,
        purpose: params.purpose,
      },
    }),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { id?: string };
  return data.id ? { id: data.id } : null;
}

export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  keySecret?: string;
}): boolean {
  const secret = (params.keySecret ?? envKeySecret).trim();
  if (!secret || !params.razorpayOrderId || !params.razorpayPaymentId || !params.razorpaySignature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');
  try {
    const a = Buffer.from(params.razorpaySignature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export async function createRazorpayPaymentLink(params: {
  orderId: string;
  orderRef: string;
  paymentId: string;
  purpose: PaymentPurpose;
  amountInr: number;
  customerName: string;
  customerEmail?: string;
  customerPhone: string;
  callbackUrl: string;
  credentials?: Pick<ResolvedRazorpayCredentials, 'keyId' | 'keySecret' | 'configured'>;
}): Promise<{ id: string; shortUrl: string; isSimulated: boolean }> {
  const creds = params.credentials || (await resolveRazorpayCredentials());
  if (!creds.configured || !creds.keyId || !creds.keySecret) {
    return {
      id: `plink_preview_${Date.now()}`,
      shortUrl: `${params.callbackUrl}?razorpay_preview=1&paymentId=${encodeURIComponent(params.paymentId)}`,
      isSimulated: true,
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(creds.keyId, creds.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountInr * 100),
      currency: 'INR',
      accept_partial: false,
      reference_id: `${params.orderRef}-${params.paymentId.slice(-6)}`,
      description: `Richa Chandrawanshi Arts — ${params.orderRef} (${params.purpose})`,
      customer: {
        name: params.customerName,
        ...(params.customerEmail ? { email: params.customerEmail } : {}),
        contact: params.customerPhone,
      },
      notify: {
        sms: false,
        email: Boolean(params.customerEmail),
      },
      reminder_enable: true,
      notes: {
        orderId: params.orderId,
        orderRef: params.orderRef,
        paymentId: params.paymentId,
        purpose: params.purpose,
      },
      callback_url: params.callbackUrl,
      callback_method: 'get',
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay Payment Link error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; short_url: string };
  return { id: data.id, shortUrl: data.short_url, isSimulated: false };
}

export async function createRazorpayDynamicQr(params: {
  orderId: string;
  orderRef: string;
  paymentId: string;
  purpose: PaymentPurpose;
  amountInr: number;
  customerName: string;
  credentials?: Pick<ResolvedRazorpayCredentials, 'keyId' | 'keySecret' | 'configured'>;
}): Promise<{ id: string; imageUrl: string | null; isSimulated: boolean }> {
  const creds = params.credentials || (await resolveRazorpayCredentials());
  if (!creds.configured || !creds.keyId || !creds.keySecret) {
    return {
      id: `qr_preview_${Date.now()}`,
      imageUrl: null,
      isSimulated: true,
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/payments/qr_codes', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(creds.keyId, creds.keySecret),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'upi_qr',
      name: `RCA ${params.orderRef}`,
      usage: 'single_use',
      fixed_amount: true,
      payment_amount: Math.round(params.amountInr * 100),
      description: `${params.orderRef} (${params.purpose}) - ${params.customerName}`,
      notes: {
        orderId: params.orderId,
        orderRef: params.orderRef,
        paymentId: params.paymentId,
        purpose: params.purpose,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay QR error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; image_url: string };
  return { id: data.id, imageUrl: data.image_url, isSimulated: false };
}

export async function fetchRazorpayPaymentLinkStatus(
  paymentLinkId: string,
  credentials?: Pick<ResolvedRazorpayCredentials, 'keyId' | 'keySecret' | 'configured'>
): Promise<{ status: string; paymentId?: string }> {
  const creds = credentials || (await resolveRazorpayCredentials());
  if (!creds.configured || !creds.keyId || !creds.keySecret) {
    return { status: 'created' };
  }
  const res = await fetch(`https://api.razorpay.com/v1/payment_links/${paymentLinkId}`, {
    headers: { Authorization: basicAuthHeader(creds.keyId, creds.keySecret) },
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Razorpay status (${res.status})`);
  }
  const data = (await res.json()) as {
    status: string;
    payments?: { payment_id?: string; status?: string }[];
  };
  const paidAttempt = data.payments?.find((p) => p.status === 'captured');
  return {
    status: data.status,
    paymentId: paidAttempt?.payment_id,
  };
}

export async function fetchRazorpayQrStatus(
  qrId: string,
  credentials?: Pick<ResolvedRazorpayCredentials, 'keyId' | 'keySecret' | 'configured'>
): Promise<{ status: string; paymentId?: string }> {
  const creds = credentials || (await resolveRazorpayCredentials());
  if (!creds.configured || !creds.keyId || !creds.keySecret || !qrId) {
    return { status: 'created' };
  }
  const res = await fetch(`https://api.razorpay.com/v1/payments/qr_codes/${qrId}/payments`, {
    headers: { Authorization: basicAuthHeader(creds.keyId, creds.keySecret) },
  });
  if (!res.ok) {
    return { status: 'pending' };
  }
  const data = (await res.json()) as {
    items?: { id?: string; status?: string }[];
  };
  const captured = data.items?.find((it) => it.status === 'captured');
  return {
    status: captured ? 'paid' : 'pending',
    paymentId: captured?.id,
  };
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  if (!rawBody || !signature || !secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');
  try {
    const a = Buffer.from(signature, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
