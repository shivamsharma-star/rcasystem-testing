import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildManualUpiUri,
  calculateOrderTotals,
  recomputeOrderPaymentState,
} from '../src/lib/payments/calculations';
import {
  detectRazorpayMode,
  maskSecret,
  resolveRazorpayCredentials,
  verifyRazorpayCheckoutSignature,
} from '../src/lib/payments/razorpay';
import { saveSavedRazorpayConfig } from '../src/lib/firebase/repository';

test('calculateOrderTotals computes subtotal, shipping, discount, and clamps negative values', () => {
  const totals = calculateOrderTotals({
    items: [
      { quantity: 2, unitAmountInr: 18500 },
      { quantity: 1, unitAmountInr: 12000 },
    ],
    shippingInr: 2500,
    discountInr: 1500,
  });

  assert.equal(totals.subtotalInr, 49000);
  assert.equal(totals.shippingInr, 2500);
  assert.equal(totals.discountInr, 1500);
  assert.equal(totals.totalInr, 50000);

  const clamped = calculateOrderTotals({
    items: [{ quantity: 1, unitAmountInr: 1000 }],
    shippingInr: -500,
    discountInr: 99999,
  });
  assert.equal(clamped.shippingInr, 0);
  assert.equal(clamped.discountInr, 1000);
  assert.equal(clamped.totalInr, 0);
});

test('recomputeOrderPaymentState transitions confirmed -> advance_paid -> paid and ignores failed/pending', () => {
  const step1 = recomputeOrderPaymentState(
    40000,
    [
      { status: 'failed', amountInr: 40000 },
      { status: 'pending', amountInr: 20000 },
      { status: 'paid', amountInr: 20000 },
    ],
    'confirmed'
  );
  assert.equal(step1.paidAmountInr, 20000);
  assert.equal(step1.outstandingInr, 20000);
  assert.equal(step1.nextStatus, 'advance_paid');

  const step2 = recomputeOrderPaymentState(
    40000,
    [
      { status: 'paid', amountInr: 20000 },
      { status: 'paid', amountInr: 20000 },
    ],
    'advance_paid'
  );
  assert.equal(step2.paidAmountInr, 40000);
  assert.equal(step2.outstandingInr, 0);
  assert.equal(step2.nextStatus, 'paid');
});

test('buildManualUpiUri formats valid UPI QR deep link', () => {
  const uri = buildManualUpiUri({
    vpa: 'richa@upi',
    payeeName: 'Richa Chandrawanshi Arts',
    amountInr: 15000,
    orderRef: 'RCA-2026-0001',
  });
  assert.ok(uri.startsWith('upi://pay?'));
  assert.ok(uri.includes('pa=richa%40upi'));
  assert.ok(uri.includes('am=15000.00'));
  assert.ok(uri.includes('tn=RCA-2026-0001'));
});

test('Razorpay runtime credentials store, resolve, mask, pause, and remove cleanly', async () => {
  const localStore = path.join(process.cwd(), '.rca-local-store.json');
  if (fs.existsSync(localStore)) fs.unlinkSync(localStore);

  try {
    assert.equal(detectRazorpayMode('rzp_test_abc123'), 'test');
    assert.equal(detectRazorpayMode('rzp_live_xyz789'), 'live');
    assert.equal(maskSecret('super_secret_9876'), '••••••••••9876');

    await saveSavedRazorpayConfig({
      keyId: 'rzp_live_studio123',
      keySecret: 'secret_live_value_4321',
      webhookSecret: 'whsec_test_9999',
      mode: 'live',
      enabled: true,
      updatedAt: new Date().toISOString(),
      updatedBy: 'admin@example.com',
    });

    const resolved = await resolveRazorpayCredentials();
    assert.equal(resolved.configured, true);
    assert.equal(resolved.source, 'firebase');
    assert.equal(resolved.mode, 'live');
    assert.equal(resolved.keyId, 'rzp_live_studio123');
    assert.equal(resolved.webhookSecret, 'whsec_test_9999');

    // Verify checkout signature works with runtime keySecret override
    const crypto = await import('node:crypto');
    const sig = crypto
      .createHmac('sha256', resolved.keySecret)
      .update('order_1|pay_1')
      .digest('hex');
    assert.equal(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId: 'order_1',
        razorpayPaymentId: 'pay_1',
        razorpaySignature: sig,
        keySecret: resolved.keySecret,
      }),
      true
    );

    // Paused config stays stored but is not active for checkout
    await saveSavedRazorpayConfig({
      keyId: 'rzp_live_studio123',
      keySecret: 'secret_live_value_4321',
      mode: 'live',
      enabled: false,
      updatedAt: new Date().toISOString(),
    });
    const paused = await resolveRazorpayCredentials();
    assert.equal(paused.configured, false);
    assert.equal(paused.source, 'firebase');

    // Removing clears cleanly
    await saveSavedRazorpayConfig(null);
    const cleared = await resolveRazorpayCredentials();
    assert.equal(cleared.configured, false);
  } finally {
    if (fs.existsSync(localStore)) fs.unlinkSync(localStore);
  }
});
