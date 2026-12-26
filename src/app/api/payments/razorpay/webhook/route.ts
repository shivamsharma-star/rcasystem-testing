import { NextResponse } from 'next/server';
import {
  resolveRazorpayCredentials,
  verifyRazorpayWebhookSignature,
} from '@/lib/payments/razorpay';
import { markPaymentAndRecomputeOrder } from '@/lib/firebase/repository';
import {
  sendAdminPaymentAlertEmail,
  sendCustomerPaymentVerifiedEmail,
} from '@/lib/email/welcome';

export async function POST(request: Request) {
  const creds = await resolveRazorpayCredentials();
  const secret = creds.webhookSecret || '';
  const signature = request.headers.get('x-razorpay-signature') || '';
  const rawBody = await request.text();

  if (!secret) {
    return NextResponse.json(
      { error: 'Razorpay webhook secret is not configured in Firebase or env' },
      { status: 503 }
    );
  }

  if (!verifyRazorpayWebhookSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      id?: string;
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            amount?: number;
            notes?: Record<string, string>;
          };
        };
        payment_link?: {
          entity?: {
            notes?: Record<string, string>;
          };
        };
        qr_code?: {
          entity?: {
            notes?: Record<string, string>;
          };
        };
      };
    };

    const eventName = event.event || '';
    if (
      eventName !== 'payment_link.paid' &&
      eventName !== 'qr_code.credited' &&
      eventName !== 'payment.captured'
    ) {
      return NextResponse.json({ ok: true, ignored: eventName });
    }

    const paymentEntity = event.payload?.payment?.entity;
    const notes =
      paymentEntity?.notes ||
      event.payload?.payment_link?.entity?.notes ||
      event.payload?.qr_code?.entity?.notes ||
      {};

    const orderId = notes.orderId;
    const paymentId = notes.paymentId;
    if (!orderId || !paymentId) {
      return NextResponse.json({ ok: true, ignored: 'missing_order_notes' });
    }

    const result = await markPaymentAndRecomputeOrder({
      orderId,
      paymentId,
      status: 'paid',
      razorpayPaymentId: paymentEntity?.id,
      razorpayEventId: event.id,
      verifiedByEmail: 'system/razorpay-webhook',
      auditAction: 'razorpay_webhook_paid',
      auditDetails: `Auto-verified via Razorpay webhook (${eventName})`,
    });

    if (result?.order && result?.payment) {
      const verifiedOrder = result.order;
      const verifiedPayment = result.payment;
      const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
        /\/$/,
        ''
      );
      await Promise.all([
        sendAdminPaymentAlertEmail({
          orderRef: verifiedOrder.orderRef,
          customerName: verifiedOrder.customerName,
          customerEmail: verifiedOrder.customerEmail,
          customerPhone: verifiedOrder.whatsappNumber,
          amountInr: verifiedPayment.amountInr,
          purpose: verifiedPayment.purpose,
          method: verifiedPayment.method,
          status: 'paid',
          utrOrPaymentId: paymentEntity?.id || event.id,
          siteUrl,
        }).catch(() => {}),
        verifiedOrder.customerEmail
          ? sendCustomerPaymentVerifiedEmail({
              toEmail: verifiedOrder.customerEmail,
              customerName: verifiedOrder.customerName,
              orderRef: verifiedOrder.orderRef,
              amountInr: verifiedPayment.amountInr,
              totalInr: verifiedOrder.totalInr,
              outstandingInr: verifiedOrder.outstandingInr,
              utrOrPaymentId: paymentEntity?.id || verifiedPayment.id,
              siteUrl,
            }).catch(() => {})
          : Promise.resolve(),
      ]);
    }

    return NextResponse.json({ ok: true, verified: true });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Webhook processing failed' },
      { status: 500 }
    );
  }
}
