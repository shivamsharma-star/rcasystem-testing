import { NextResponse } from 'next/server';
import { getOrderByRef, listOrderPayments } from '@/lib/firebase/repository';
import { getRazorpayPublicKeyIdAsync } from '@/lib/payments/razorpay';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ orderRef: string }> }
) {
  const { orderRef } = await params;
  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const order = await getOrderByRef(orderRef, bearerToken);
  if (!order) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  const [payments, razorpayKeyId] = await Promise.all([
    listOrderPayments(order.id),
    getRazorpayPublicKeyIdAsync(bearerToken),
  ]);
  return NextResponse.json({
    order,
    payments,
    razorpayKeyId: razorpayKeyId || null,
  });
}
