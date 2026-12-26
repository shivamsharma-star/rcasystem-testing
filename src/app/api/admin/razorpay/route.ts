import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import {
  getSavedRazorpayConfig,
  saveSavedRazorpayConfig,
} from '@/lib/firebase/repository';
import {
  detectRazorpayMode,
  maskSecret,
  resolveRazorpayCredentials,
  testRazorpayCredentials,
} from '@/lib/payments/razorpay';
import type { RazorpayRuntimeConfig } from '@/types/rca';

export const dynamic = 'force-dynamic';

function buildWebhookUrl(request: Request): string {
  const url = new URL(request.url);
  const origin = (
    request.headers.get('origin') ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    url.origin
  ).replace(/\/$/, '');
  return `${origin}/api/payments/razorpay/webhook`;
}

async function buildMaskedStatus(request: Request, bearerToken?: string) {
  const creds = await resolveRazorpayCredentials(bearerToken);
  return {
    configured: creds.configured,
    source: creds.source,
    mode: creds.mode,
    enabled: creds.enabled,
    keyId: creds.keyId || '',
    hasKeySecret: Boolean(creds.keySecret),
    keySecretMasked: maskSecret(creds.keySecret),
    hasWebhookSecret: Boolean(creds.webhookSecret),
    webhookSecretMasked: maskSecret(creds.webhookSecret),
    updatedAt: creds.updatedAt || null,
    updatedBy: creds.updatedBy || null,
    webhookUrl: buildWebhookUrl(request),
  };
}

export async function GET(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const status = await buildMaskedStatus(request, bearerToken);
  return NextResponse.json({ status }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const body = (await request.json().catch(() => ({}))) as {
    action?: 'save' | 'test' | 'disconnect';
    keyId?: string;
    keySecret?: string;
    webhookSecret?: string;
    enabled?: boolean;
    verifyBeforeSave?: boolean;
  };

  try {
    if (body.action === 'disconnect') {
      await saveSavedRazorpayConfig(null);
      const status = await buildMaskedStatus(request, bearerToken);
      return NextResponse.json({ ok: true, status });
    }

    if (body.action === 'test') {
      const existing = await resolveRazorpayCredentials(bearerToken);
      const testKeyId = (body.keyId || existing.keyId || '').trim();
      const testKeySecret = (body.keySecret || existing.keySecret || '').trim();
      if (!testKeyId || !testKeySecret) {
        return NextResponse.json(
          { error: 'Please enter both Razorpay Key ID and Key Secret to test.' },
          { status: 400 }
        );
      }
      const check = await testRazorpayCredentials({ keyId: testKeyId, keySecret: testKeySecret });
      if (!check.ok) {
        return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
      }
      const status = await buildMaskedStatus(request, bearerToken);
      return NextResponse.json({
        ok: true,
        message: `Razorpay keys verified (${detectRazorpayMode(testKeyId) || 'unknown'} mode).`,
        status,
      });
    }

    if (body.action === 'save') {
      const existing = await getSavedRazorpayConfig(bearerToken);
      const cleanKeyId = (body.keyId ?? existing?.keyId ?? '').trim();
      const cleanKeySecret = (body.keySecret || existing?.keySecret || '').trim();
      const cleanWebhookSecret =
        body.webhookSecret !== undefined && body.webhookSecret !== ''
          ? body.webhookSecret.trim()
          : (existing?.webhookSecret || '').trim();

      if (!cleanKeyId) {
        return NextResponse.json({ error: 'Razorpay Key ID is required.' }, { status: 400 });
      }
      if (!cleanKeyId.startsWith('rzp_')) {
        return NextResponse.json(
          { error: 'Razorpay Key ID must start with rzp_test_ or rzp_live_.' },
          { status: 400 }
        );
      }
      if (!cleanKeySecret) {
        return NextResponse.json(
          { error: 'Razorpay Key Secret is required.' },
          { status: 400 }
        );
      }

      if (body.verifyBeforeSave) {
        const check = await testRazorpayCredentials({
          keyId: cleanKeyId,
          keySecret: cleanKeySecret,
        });
        if (!check.ok) {
          return NextResponse.json({ error: check.error }, { status: 400 });
        }
      }

      const mode = detectRazorpayMode(cleanKeyId) || 'test';
      const config: RazorpayRuntimeConfig = {
        keyId: cleanKeyId,
        keySecret: cleanKeySecret,
        ...(cleanWebhookSecret ? { webhookSecret: cleanWebhookSecret } : {}),
        mode,
        enabled: body.enabled !== false,
        updatedAt: new Date().toISOString(),
        updatedBy: actor.email,
      };

      await saveSavedRazorpayConfig(config);
      const status = await buildMaskedStatus(request, bearerToken);
      return NextResponse.json({
        ok: true,
        status,
        runtimeConfig: config,
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to save Razorpay configuration' },
      { status: 500 }
    );
  }
}
