import type { OrderLineItem, OrderStatus, PaymentRecord } from '@/types/rca';

export interface OrderTotalsInput {
  items: Pick<OrderLineItem, 'quantity' | 'unitAmountInr'>[];
  shippingInr: number;
  discountInr: number;
}

export interface OrderTotalsResult {
  subtotalInr: number;
  shippingInr: number;
  discountInr: number;
  totalInr: number;
}

/**
 * Computes deterministic INR order totals in integer rupees.
 * Clamps negative adjustments and prevents discount from making total negative.
 */
export function calculateOrderTotals(input: OrderTotalsInput): OrderTotalsResult {
  const subtotalInr = input.items.reduce((sum, item) => {
    const qty = Math.max(1, Math.round(item.quantity));
    const unit = Math.max(0, Math.round(item.unitAmountInr));
    return sum + qty * unit;
  }, 0);

  const shippingInr = Math.max(0, Math.round(input.shippingInr));
  const rawDiscount = Math.max(0, Math.round(input.discountInr));
  const maxAllowedDiscount = subtotalInr + shippingInr;
  const discountInr = Math.min(rawDiscount, maxAllowedDiscount);
  const totalInr = subtotalInr + shippingInr - discountInr;

  return {
    subtotalInr,
    shippingInr,
    discountInr,
    totalInr,
  };
}

/**
 * Recomputes paidAmountInr, outstandingInr, and next OrderStatus solely from
 * verified paid PaymentRecords (never double-counting pending/failed attempts).
 */
export function recomputeOrderPaymentState(
  totalInr: number,
  payments: Pick<PaymentRecord, 'status' | 'amountInr'>[],
  currentStatus: OrderStatus
): {
  paidAmountInr: number;
  outstandingInr: number;
  nextStatus: OrderStatus;
} {
  const paidAmountInr = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + Math.max(0, Math.round(p.amountInr)), 0);

  const outstandingInr = Math.max(0, Math.round(totalInr) - paidAmountInr);

  if (currentStatus === 'cancelled' || currentStatus === 'refunded') {
    return { paidAmountInr, outstandingInr, nextStatus: currentStatus };
  }

  let nextStatus: OrderStatus = currentStatus;
  if (paidAmountInr >= totalInr && totalInr > 0) {
    if (currentStatus === 'confirmed' || currentStatus === 'advance_paid') {
      nextStatus = 'paid';
    }
  } else if (paidAmountInr > 0) {
    if (currentStatus === 'confirmed') {
      nextStatus = 'advance_paid';
    }
  }

  return { paidAmountInr, outstandingInr, nextStatus };
}

/**
 * Generates an India-standard NPCI UPI deep link URI for QR rendering and mobile app launch.
 * Uses encodeURIComponent (%20 for spaces instead of +) for maximum compatibility with GPay, PhonePe, Paytm, and BHIM.
 */
export function buildManualUpiUri(params: {
  vpa: string;
  payeeName: string;
  amountInr: number;
  orderRef: string;
}): string {
  const vpa = params.vpa.trim();
  const payeeName = params.payeeName.trim() || 'Richa Chandrawanshi Arts';
  const safeAmount = Math.max(1, Number(params.amountInr) || 1);
  const amount = (Math.round(safeAmount * 100) / 100).toFixed(2);
  const note = (params.orderRef || 'RCA Order').trim();
  return [
    `pa=${encodeURIComponent(vpa)}`,
    `pn=${encodeURIComponent(payeeName)}`,
    `am=${encodeURIComponent(amount)}`,
    `cu=INR`,
    `tn=${encodeURIComponent(note)}`,
  ]
    .join('&')
    .replace(/^/, 'upi://pay?');
}

export function isValidUpiVpa(vpa: string): boolean {
  const trimmed = vpa.trim();
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z][a-zA-Z0-9._-]{1,64}$/.test(trimmed);
}
