import { NextResponse } from 'next/server';
import { verifySignedInUserFromRequest, verifyStaffFromRequest } from '@/lib/firebase/admin';
import { sendAdminFcmPushNotification } from '@/lib/firebase/fcmAdmin';
import {
  fetchRazorpayPaymentLinkStatus,
  fetchRazorpayQrStatus,
  resolveRazorpayCredentials,
  verifyRazorpayCheckoutSignature,
} from '@/lib/payments/razorpay';
import {
  getOrderById,
  getSiteSettings,
  hydrateOrderInLocalStore,
  listOrderPayments,
  markPaymentAndRecomputeOrder,
} from '@/lib/firebase/repository';
import type { OrderRecord, PaymentRecord } from '@/types/rca';
import {
  sendAdminPaymentAlertEmail,
  sendCustomerPaymentVerifiedEmail,
} from '@/lib/email/welcome';

async function finalizeVerifiedPayment(params: {
  orderId: string;
  target: PaymentRecord;
  razorpayPaymentId?: string;
  actorEmail: string;
  auditAction: string;
  auditDetails: string;
  siteUrl: string;
}) {
  const result = await markPaymentAndRecomputeOrder({
    orderId: params.orderId,
    paymentId: params.target.id,
    status: 'paid',
    razorpayPaymentId: params.razorpayPaymentId,
    verifiedByEmail: params.actorEmail,
    auditAction: params.auditAction,
    auditDetails: params.auditDetails,
  });

  if (result?.order) {
    const verifiedOrder = result.order;
    const settings = await getSiteSettings();
    const notif = settings.notificationSettings;

    await Promise.all([
      notif?.emailAdminOnPayment !== false
        ? sendAdminPaymentAlertEmail({
            orderRef: verifiedOrder.orderRef,
            customerName: verifiedOrder.customerName,
            customerEmail: verifiedOrder.customerEmail,
            customerPhone: verifiedOrder.whatsappNumber,
            amountInr: params.target.amountInr,
            purpose: params.target.purpose,
            method: params.target.method,
            status: 'paid',
            utrOrPaymentId:
              params.razorpayPaymentId || params.target.razorpayPaymentLinkId || params.target.id,
            siteUrl: params.siteUrl,
          }).catch(() => {})
        : Promise.resolve(),
      notif?.emailUserOnPaymentVerified !== false && verifiedOrder.customerEmail
        ? sendCustomerPaymentVerifiedEmail({
            toEmail: verifiedOrder.customerEmail,
            customerName: verifiedOrder.customerName,
            orderRef: verifiedOrder.orderRef,
            amountInr: params.target.amountInr,
            totalInr: verifiedOrder.totalInr,
            outstandingInr: verifiedOrder.outstandingInr,
            utrOrPaymentId: params.razorpayPaymentId || params.target.id,
            siteUrl: params.siteUrl,
          }).catch(() => {})
        : Promise.resolve(),
      notif?.fcmEnabled && notif?.notifyOnPayment
        ? sendAdminFcmPushNotification({
            title: `Payment Verified · ${verifiedOrder.orderRef}`,
            body: `₹${params.target.amountInr} confirmed from ${verifiedOrder.customerName}`,
            link: '/admin',
          }).catch(() => {})
        : Promise.resolve(),
    ]);
  }
  return result;
}

/**
 * Verifies Razorpay payment link / QR / Checkout signature directly against Razorpay API.
 * Usable by both Admin ("Verify Status") and automatic polling/callbacks on /pay/[orderRef].
 */
export async function POST(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  const signedInUser = actor ? null : await verifySignedInUserFromRequest(request);

  const body = (await request.json().catch(() => ({}))) as {
    orderId?: string;
    paymentId?: string;
    razorpayPaymentLinkId?: string;
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    razorpaySignature?: string;
    orderSnapshot?: OrderRecord;
  };

  if (!actor && !signedInUser && !body.razorpayPaymentLinkId && !body.razorpaySignature) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (body.orderSnapshot) {
    hydrateOrderInLocalStore(body.orderSnapshot);
  }

  const orderId = String(body.orderId || body.orderSnapshot?.id || '');
  if (!orderId) {
    return NextResponse.json({ error: 'Order id is required' }, { status: 400 });
  }

  const order = await getOrderById(orderId, bearerToken);
  const payments = await listOrderPayments(orderId);
  const target =
    payments.find((p) => body.paymentId && p.id === body.paymentId) ||
    payments.find(
      (p) => body.razorpayPaymentLinkId && p.razorpayPaymentLinkId === body.razorpayPaymentLinkId
    ) ||
    payments.find((p) => body.razorpayOrderId && p.razorpayOrderId === body.razorpayOrderId) ||
    payments.find(
      (p) =>
        (p.method === 'razorpay_link' || p.method === 'razorpay_qr' || p.method === 'both') &&
        p.status !== 'paid'
    ) ||
    payments.find((p) => p.method === 'razorpay_link' || p.method === 'razorpay_qr' || p.method === 'both');

  if (!target || (!target.razorpayPaymentLinkId && !target.razorpayQrId && !target.razorpayOrderId)) {
    return NextResponse.json({ error: 'Razorpay payment record not found' }, { status: 404 });
  }

  if (target.status === 'paid') {
    return NextResponse.json({ verified: true, alreadyPaid: true, order, payment: target });
  }

  const rzpCreds = await resolveRazorpayCredentials(bearerToken);
  if (!rzpCreds.configured) {
    return NextResponse.json({
      verified: false,
      remoteStatus: 'razorpay_keys_not_configured',
    });
  }

  const originHeader = request.headers.get('origin');
  const siteUrl = (originHeader || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
    /\/$/,
    ''
  );
  const actorEmail = actor?.email || signedInUser?.email || 'razorpay/auto-verify';

  // 1. Direct Razorpay Checkout HMAC signature verification
  if (body.razorpayOrderId && body.razorpayPaymentId && body.razorpaySignature) {
    const validSig = verifyRazorpayCheckoutSignature({
      razorpayOrderId: body.razorpayOrderId,
      razorpayPaymentId: body.razorpayPaymentId,
      razorpaySignature: body.razorpaySignature,
      keySecret: rzpCreds.keySecret,
    });
    if (!validSig) {
      return NextResponse.json({ verified: false, error: 'Invalid Razorpay payment signature' }, { status: 400 });
    }
    const result = await finalizeVerifiedPayment({
      orderId,
      target,
      razorpayPaymentId: body.razorpayPaymentId,
      actorEmail,
      auditAction: 'razorpay_checkout_verified',
      auditDetails: `Auto-verified via Razorpay Checkout signature (${body.razorpayPaymentId})`,
      siteUrl,
    });
    return NextResponse.json({ verified: true, result });
  }

  // 2. Payment Link or Dynamic QR API verification
  const remote = target.razorpayPaymentLinkId
    ? await fetchRazorpayPaymentLinkStatus(target.razorpayPaymentLinkId, rzpCreds)
    : await fetchRazorpayQrStatus(target.razorpayQrId || '', rzpCreds);

  if (remote.status === 'paid') {
    const result = await finalizeVerifiedPayment({
      orderId,
      target,
      razorpayPaymentId: remote.paymentId,
      actorEmail,
      auditAction: 'razorpay_status_verified',
      auditDetails: `Auto-verified via Razorpay API (${actorEmail})`,
      siteUrl,
    });
    return NextResponse.json({ verified: true, result });
  }

  return NextResponse.json({ verified: false, remoteStatus: remote.status });
}
