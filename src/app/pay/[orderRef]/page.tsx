import React from 'react';
import type { Metadata } from 'next';
import { getOrderByRef, getSiteSettings, listOrderPayments } from '@/lib/firebase/repository';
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
  const [order, settings] = await Promise.all([
    getOrderByRef(orderRef),
    getSiteSettings(),
  ]);
  const payments = order ? await listOrderPayments(order.id) : [];

  const upiVpa =
    settings.paymentSettings?.upiVpa?.trim() ||
    process.env.NEXT_PUBLIC_RCA_UPI_VPA ||
    'richachandrawanshi@upi';
  const upiName =
    settings.paymentSettings?.upiName?.trim() ||
    process.env.NEXT_PUBLIC_RCA_UPI_NAME ||
    'Richa Chandrawanshi Arts';
  const whatsappNumber =
    settings.contact.whatsappNumber?.trim() ||
    process.env.NEXT_PUBLIC_RCA_WHATSAPP ||
    '918660693683';

  return (
    <PaymentPortal
      initialOrder={order}
      orderRefFallback={orderRef}
      initialPayments={payments}
      upiVpa={upiVpa}
      upiName={upiName}
      whatsappNumber={whatsappNumber}
    />
  );
}
