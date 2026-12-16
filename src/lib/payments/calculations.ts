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
 * Generates an India-standard UPI deep link URI for QR rendering.
 */
export function buildManualUpiUri(params: {
  vpa: string;
  payeeName: string;
  amountInr: number;
  orderRef: string;
}): string {
  const amount = Math.max(1, Math.round(params.amountInr)).toFixed(2);
  const query = new URLSearchParams({
    pa: params.vpa,
    pn: params.payeeName,
    am: amount,
    cu: 'INR',
    tn: params.orderRef,
  });
  return `upi://pay?${query.toString()}`;
}
