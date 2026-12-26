import { NextResponse } from 'next/server';
import { verifyStaffFromRequest } from '@/lib/firebase/admin';
import { createPaymentRequestSchema } from '@/lib/validators';
import {
  appendAuditLog,
  createPaymentRecord,
  getOrderById,
  getSiteSettings,
  hydrateOrderInLocalStore,
  updatePaymentRecord,
} from '@/lib/firebase/repository';
import { sendOrderPaymentLinkEmail } from '@/lib/email/welcome';
import type { OrderRecord } from '@/types/rca';
import {
  createRazorpayDynamicQr,
  createRazorpayOrder,
  createRazorpayPaymentLink,
  resolveRazorpayCredentials,
} from '@/lib/payments/razorpay';
import { buildManualUpiUri } from '@/lib/payments/calculations';

export async function POST(request: Request) {
  const actor = await verifyStaffFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Unauthorized studio access' }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      orderSnapshot?: OrderRecord;
      [key: string]: unknown;
    };
    const parsed = createPaymentRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid payment request' },
        { status: 400 }
      );
    }

    if (body.orderSnapshot) {
      hydrateOrderInLocalStore(body.orderSnapshot);
    }
    const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const order = await getOrderById(parsed.data.orderId, bearerToken);
    if (!order) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    const originHeader = request.headers.get('origin');
    const siteUrl = (originHeader || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
      /\/$/,
      ''
    );
    const portalUrl = `${siteUrl}/pay/${order.orderRef}`;
    const vpa = process.env.NEXT_PUBLIC_RCA_UPI_VPA || 'richachandrawanshi@upi';
    const payeeName = process.env.NEXT_PUBLIC_RCA_UPI_NAME || 'Richa Chandrawanshi Arts';

    const siteSettings = await getSiteSettings();
    const allowLinkEmail = siteSettings.notificationSettings?.emailUserOnPaymentLink !== false;
    const rzpCreds = await resolveRazorpayCredentials(bearerToken);

    const notifyCustomerWithLink = async (paymentUrl: string) => {
      if (body.sendEmail === false || !allowLinkEmail || !order.customerEmail) return null;
      const itemsSummary = order.items
        .map((it) => `${it.artworkName} (${it.sizeInches}) × ${it.quantity}`)
        .join(', ');
      const emailResult = await sendOrderPaymentLinkEmail({
        toEmail: order.customerEmail,
        customerName: order.customerName,
        orderRef: order.orderRef,
        itemsSummary,
        totalAmountInr: order.totalInr,
        payableAmountInr: parsed.data.amountInr,
        purpose: parsed.data.purpose,
        paymentUrl,
        portalUrl,
      }).catch(() => ({ sent: false, status: 'email_error' }));

      return emailResult;
    };

    // Create initial pending payment record first so paymentId can be embedded in Razorpay notes
    const created = await createPaymentRecord({
      orderId: order.id,
      orderRef: order.orderRef,
      method: parsed.data.method,
      purpose: parsed.data.purpose,
      amountInr: parsed.data.amountInr,
      status: 'pending',
      notes: parsed.data.notes,
      upiUri:
        parsed.data.method === 'manual_upi' || parsed.data.method === 'both'
          ? buildManualUpiUri({
              vpa,
              payeeName,
              amountInr: parsed.data.amountInr,
              orderRef: order.orderRef,
            })
          : null,
    });

    if (parsed.data.method === 'razorpay_link' || parsed.data.method === 'both') {
      const wantQr = parsed.data.method === 'both';
      const [link, rzpOrder, dynQr] = await Promise.all([
        createRazorpayPaymentLink({
          orderId: order.id,
          orderRef: order.orderRef,
          paymentId: created.id,
          purpose: parsed.data.purpose,
          amountInr: parsed.data.amountInr,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          customerPhone: order.whatsappNumber,
          callbackUrl: `${siteUrl}/pay/${order.orderRef}`,
          credentials: rzpCreds,
        }),
        createRazorpayOrder({
          orderId: order.id,
          orderRef: order.orderRef,
          paymentId: created.id,
          purpose: parsed.data.purpose,
          amountInr: parsed.data.amountInr,
          credentials: rzpCreds,
        }).catch(() => null),
        wantQr
          ? createRazorpayDynamicQr({
              orderId: order.id,
              orderRef: order.orderRef,
              paymentId: created.id,
              purpose: parsed.data.purpose,
              amountInr: parsed.data.amountInr,
              customerName: order.customerName,
              credentials: rzpCreds,
            }).catch(() => null)
          : Promise.resolve(null),
      ]);

      created.razorpayPaymentLinkId = link.id;
      created.razorpayShortUrl = link.shortUrl;
      created.razorpayOrderId = rzpOrder?.id || null;
      if (dynQr) {
        created.razorpayQrId = dynQr.id;
        created.razorpayQrImageUrl = dynQr.imageUrl;
      }
      await updatePaymentRecord(order.id, created.id, {
        razorpayPaymentLinkId: link.id,
        razorpayShortUrl: link.shortUrl,
        ...(rzpOrder?.id ? { razorpayOrderId: rzpOrder.id } : {}),
        ...(dynQr ? { razorpayQrId: dynQr.id, razorpayQrImageUrl: dynQr.imageUrl } : {}),
      });
      await appendAuditLog(
        order.id,
        actor.email,
        wantQr ? 'razorpay_both_generated' : 'payment_link_generated',
        `Generated ${link.isSimulated ? 'preview ' : ''}${wantQr ? 'Razorpay Link + UPI QR' : 'Razorpay link'} for ₹${parsed.data.amountInr} (${parsed.data.purpose})`
      );
      const paymentUrl = link.isSimulated ? portalUrl : link.shortUrl;
      const emailResult = await notifyCustomerWithLink(paymentUrl);
      return NextResponse.json({
        payment: created,
        razorpayKeyId: (rzpCreds.configured && rzpCreds.keyId) || null,
        isSimulated: link.isSimulated,
        portalUrl,
        paymentUrl,
        emailResult,
      });
    }

    if (parsed.data.method === 'razorpay_qr') {
      const qr = await createRazorpayDynamicQr({
        orderId: order.id,
        orderRef: order.orderRef,
        paymentId: created.id,
        purpose: parsed.data.purpose,
        amountInr: parsed.data.amountInr,
        customerName: order.customerName,
        credentials: rzpCreds,
      });

      created.razorpayQrId = qr.id;
      created.razorpayQrImageUrl = qr.imageUrl;
      const upiUri = buildManualUpiUri({
        vpa,
        payeeName,
        amountInr: parsed.data.amountInr,
        orderRef: order.orderRef,
      });
      created.upiUri = upiUri;
      await updatePaymentRecord(order.id, created.id, {
        razorpayQrId: qr.id,
        razorpayQrImageUrl: qr.imageUrl,
        upiUri,
      });
      await appendAuditLog(
        order.id,
        actor.email,
        'razorpay_qr_generated',
        `Generated ${qr.isSimulated ? 'preview ' : ''}Razorpay dynamic QR for ₹${parsed.data.amountInr}`
      );
      const emailResult = await notifyCustomerWithLink(portalUrl);
      return NextResponse.json({
        payment: created,
        isSimulated: qr.isSimulated,
        portalUrl,
        paymentUrl: portalUrl,
        emailResult,
      });
    }

    await appendAuditLog(
      order.id,
      actor.email,
      'manual_upi_requested',
      `Issued Manual UPI QR request for ₹${parsed.data.amountInr}`
    );
    const emailResult = await notifyCustomerWithLink(portalUrl);
    return NextResponse.json({
      payment: created,
      isSimulated: false,
      portalUrl,
      paymentUrl: portalUrl,
      emailResult,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unable to generate payment';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
