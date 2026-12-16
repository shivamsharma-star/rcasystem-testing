import { NextResponse } from 'next/server';
import { manualUpiSubmissionSchema } from '@/lib/validators';
import { verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import {
  appendAuditLog,
  createPaymentRecord,
  getOrderByRef,
  getSiteSettings,
  hydrateOrderInLocalStore,
} from '@/lib/firebase/repository';
import type { OrderRecord } from '@/types/rca';
import { buildManualUpiUri } from '@/lib/payments/calculations';
import { sendAdminPaymentAlertEmail } from '@/lib/email/welcome';

export async function POST(request: Request) {
  try {
    const signedInUser = await verifySignedInUserFromRequest(request);
    if (!signedInUser) {
      return NextResponse.json(
        { error: 'Please sign in with Google before submitting UPI payment proof.' },
        { status: 401 }
      );
    }

    const body = (await request.json()) as {
      orderSnapshot?: OrderRecord;
      [key: string]: unknown;
    };
    const parsed = manualUpiSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid UPI submission' },
        { status: 400 }
      );
    }

    if (body.orderSnapshot) {
      hydrateOrderInLocalStore(body.orderSnapshot);
    }
    const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const order = await getOrderByRef(parsed.data.orderRef, bearerToken);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const vpa = process.env.NEXT_PUBLIC_RCA_UPI_VPA || 'richachandrawanshi@upi';
    const payeeName = process.env.NEXT_PUBLIC_RCA_UPI_NAME || 'Richa Chandrawanshi Arts';

    const payment = await createPaymentRecord({
      orderId: order.id,
      orderRef: order.orderRef,
      method: 'manual_upi',
      purpose: parsed.data.purpose,
      amountInr: parsed.data.amountInr,
      status: 'manual_review',
      upiUri: buildManualUpiUri({
        vpa,
        payeeName,
        amountInr: parsed.data.amountInr,
        orderRef: order.orderRef,
      }),
      utrNumber: parsed.data.utrNumber,
      transactionTime: parsed.data.transactionTime,
      payerUpiId: parsed.data.payerUpiId || null,
      screenshotUrl: parsed.data.screenshotUrl || null,
      manuallyVerified: false,
      notes: `Submitted UTR ${parsed.data.utrNumber} (Paid at ${parsed.data.transactionTime})`,
    });

    await appendAuditLog(
      order.id,
      'customer',
      'manual_upi_submitted',
      `Customer submitted UTR ${parsed.data.utrNumber} (Txn time: ${parsed.data.transactionTime}) for ₹${parsed.data.amountInr} (awaiting time-match review)`
    );

    const originHeader = request.headers.get('origin');
    const siteUrl = (originHeader || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );

    const settings = await getSiteSettings();
    const notif = settings.notificationSettings;

    const adminEmailRes =
      notif?.emailAdminOnPayment !== false
        ? await sendAdminPaymentAlertEmail({
            orderRef: order.orderRef,
            customerName: order.customerName,
            customerEmail: order.customerEmail || signedInUser.email,
            customerPhone: order.whatsappNumber,
            amountInr: parsed.data.amountInr,
            purpose: parsed.data.purpose,
            method: 'manual_upi',
            status: 'manual_review',
            utrOrPaymentId: `${parsed.data.utrNumber} @ ${parsed.data.transactionTime}`,
            screenshotUrl: parsed.data.screenshotUrl || undefined,
            siteUrl,
          }).catch(() => ({ sentCount: 0, status: 'email_error' }))
        : { sentCount: 0, status: 'disabled_by_admin' };

    if (notif?.fcmEnabled && notif?.notifyOnPayment) {
      await sendAdminFcmPushNotification({
        title: `Manual UPI Submitted · ${order.orderRef}`,
        body: `₹${parsed.data.amountInr} · UTR ${parsed.data.utrNumber} by ${order.customerName}`,
        link: '/admin',
      }).catch(() => {});
    }

    return NextResponse.json({
      payment,
      adminEmailSent: adminEmailRes.sentCount > 0,
      adminEmailStatus: adminEmailRes.status,
      message:
        adminEmailRes.sentCount > 0
          ? 'Transaction ID / UTR submitted and emailed to Studio Admin for verification.'
          : 'Transaction ID / UTR submitted and queued in Admin Orders & Payments for verification.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to submit manual UPI verification' }, { status: 500 });
  }
}
