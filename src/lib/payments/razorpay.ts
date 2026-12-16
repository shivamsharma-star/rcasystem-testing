import crypto from 'crypto';
import type { PaymentPurpose } from '@/types/rca';

const keyId = process.env.RAZORPAY_KEY_ID || '';
const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

export const isRazorpayConfigured = Boolean(keyId && keySecret);

export function getRazorpayPublicKeyId(): string {
  return process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || keyId || '';
}

function basicAuthHeader(): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

export async function createRazorpayOrder(params: {
  orderId: string;
  orderRef: string;
  paymentId: string;
  purpose: PaymentPurpose;
  amountInr: number;
}): Promise<{ id: string } | null> {
  if (!isRazorpayConfigured) return null;
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(),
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
}): boolean {
  if (!keySecret || !params.razorpayOrderId || !params.razorpayPaymentId || !params.razorpaySignature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', keySecret)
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
}): Promise<{ id: string; shortUrl: string; isSimulated: boolean }> {
  if (!isRazorpayConfigured) {
    return {
      id: `plink_preview_${Date.now()}`,
      shortUrl: `${params.callbackUrl}?razorpay_preview=1&paymentId=${encodeURIComponent(params.paymentId)}`,
      isSimulated: true,
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/payment_links', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(),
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
}): Promise<{ id: string; imageUrl: string | null; isSimulated: boolean }> {
  if (!isRazorpayConfigured) {
    return {
      id: `qr_preview_${Date.now()}`,
      imageUrl: null,
      isSimulated: true,
    };
  }

  const res = await fetch('https://api.razorpay.com/v1/payments/qr_codes', {
    method: 'POST',
    headers: {
      Authorization: basicAuthHeader(),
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
  paymentLinkId: string
): Promise<{ status: string; paymentId?: string }> {
  if (!isRazorpayConfigured) {
    return { status: 'created' };
  }
  const res = await fetch(`https://api.razorpay.com/v1/payment_links/${paymentLinkId}`, {
    headers: { Authorization: basicAuthHeader() },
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
  qrId: string
): Promise<{ status: string; paymentId?: string }> {
  if (!isRazorpayConfigured || !qrId) {
    return { status: 'created' };
  }
  const res = await fetch(`https://api.razorpay.com/v1/payments/qr_codes/${qrId}/payments`, {
    headers: { Authorization: basicAuthHeader() },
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
