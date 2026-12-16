import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildManualUpiUri,
  calculateOrderTotals,
  recomputeOrderPaymentState,
} from '../src/lib/payments/calculations';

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
