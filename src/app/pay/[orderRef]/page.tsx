import React from 'react';
import type { Metadata } from 'next';
import { getOrderByRef, listOrderPayments } from '@/lib/firebase/repository';
import { PaymentPortal } from '@/components/payments/PaymentPortal';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Order Payment Portal',
  robots: { index: false, follow: false },
};

export default async function PayOrderPage({
  params,
}: {
  params: Promise<{ orderRef: string }>;
}) {
  const { orderRef } = await params;
  const order = await getOrderByRef(orderRef);
  const payments = order ? await listOrderPayments(order.id) : [];

  return (
    <PaymentPortal
      initialOrder={order}
      orderRefFallback={orderRef}
      initialPayments={payments}
      upiVpa={process.env.NEXT_PUBLIC_RCA_UPI_VPA || 'richachandrawanshi@upi'}
      upiName={process.env.NEXT_PUBLIC_RCA_UPI_NAME || 'Richa Chandrawanshi Arts'}
      whatsappNumber={process.env.NEXT_PUBLIC_RCA_WHATSAPP || '918660693683'}
    />
  );
}
