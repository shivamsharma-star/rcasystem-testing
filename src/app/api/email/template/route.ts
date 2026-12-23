import { z } from 'zod';
import {
  authorizeEmailRequest,
  emailJsonResponse,
  emailOptionsResponse,
} from '@/lib/email/apiAuth';
import {
  getEmailMailerProvider,
  sendAdminPaymentAlertEmail,
  sendCustomerPaymentVerifiedEmail,
  sendNewUserWelcomeEmail,
  sendOrderPaymentLinkEmail,
} from '@/lib/email/welcome';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const emailSchema = z.string().trim().email();

const templateSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('welcome'),
    to: emailSchema,
    displayName: z.string().trim().max(120).optional(),
    siteUrl: z.string().trim().url().optional(),
  }),
  z.object({
    type: z.literal('payment_link'),
    to: emailSchema,
    customerName: z.string().trim().min(1).max(120),
    orderRef: z.string().trim().min(1).max(80),
    itemsSummary: z.string().trim().max(500).optional(),
    totalAmountInr: z.number().nonnegative(),
    payableAmountInr: z.number().positive(),
    purpose: z.string().trim().min(1).max(120),
    paymentUrl: z.string().trim().url(),
    portalUrl: z.string().trim().url(),
  }),
  z.object({
    type: z.literal('payment_verified'),
    to: emailSchema,
    customerName: z.string().trim().min(1).max(120),
    orderRef: z.string().trim().min(1).max(80),
    amountInr: z.number().positive(),
    totalInr: z.number().nonnegative(),
    outstandingInr: z.number().nonnegative(),
    utrOrPaymentId: z.string().trim().max(120).optional(),
    siteUrl: z.string().trim().url().optional(),
  }),
  z.object({
    type: z.literal('admin_payment_alert'),
    orderRef: z.string().trim().min(1).max(80),
    customerName: z.string().trim().min(1).max(120),
    customerEmail: emailSchema.optional(),
    customerPhone: z.string().trim().max(40).optional(),
    amountInr: z.number().positive(),
    purpose: z.string().trim().min(1).max(120),
    method: z.string().trim().min(1).max(60),
    status: z.enum(['manual_review', 'paid']),
    utrOrPaymentId: z.string().trim().max(120).optional(),
    screenshotUrl: z.string().trim().url().nullable().optional(),
    siteUrl: z.string().trim().url().optional(),
  }),
]);

export async function OPTIONS(request: Request) {
  return emailOptionsResponse(request);
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return emailJsonResponse({ ok: false, error: 'Invalid JSON request body.' }, request, {
      status: 400,
    });
  }

  const parsed = templateSchema.safeParse(body);
  if (!parsed.success) {
    return emailJsonResponse(
      {
        ok: false,
        error: parsed.error.errors[0]?.message || 'Invalid template email payload.',
      },
      request,
      { status: 400 }
    );
  }

  const data = parsed.data;
  const allowSignedInUser = data.type === 'welcome' || data.type === 'admin_payment_alert';
  const auth = await authorizeEmailRequest(request, { allowSignedInUser });

  if (!auth.authorized) {
    return emailJsonResponse(
      {
        ok: false,
        error: 'Unauthorized. Pass a valid x-api-key (MAIL_API_KEY) or authorized Firebase ID token.',
      },
      request,
      { status: 401 }
    );
  }

  // Signed-in non-admin users may only trigger a welcome email to their own verified address.
  if (
    data.type === 'welcome' &&
    auth.mode === 'user' &&
    data.to.toLowerCase() !== (auth.userEmail || '').toLowerCase()
  ) {
    return emailJsonResponse(
      { ok: false, error: 'Forbidden. Users can only send welcome email to their own address.' },
      request,
      { status: 403 }
    );
  }

  const provider = getEmailMailerProvider();

  try {
    if (data.type === 'admin_payment_alert') {
      const res = await sendAdminPaymentAlertEmail({
        orderRef: data.orderRef,
        customerName: data.customerName,
        customerEmail: data.customerEmail,
        customerPhone: data.customerPhone,
        amountInr: data.amountInr,
        purpose: data.purpose,
        method: data.method,
        status: data.status,
        utrOrPaymentId: data.utrOrPaymentId,
        screenshotUrl: data.screenshotUrl,
        siteUrl: data.siteUrl,
      });
      const ok = res.sentCount > 0;
      const statusCode =
        res.status === 'skipped_mailer_not_configured' ? 503 : ok ? 200 : 502;
      return emailJsonResponse({ ok, sent: ok, ...res, provider }, request, {
        status: statusCode,
      });
    }

    const res =
      data.type === 'welcome'
        ? await sendNewUserWelcomeEmail({
            toEmail: data.to,
            displayName: data.displayName || 'Collector',
            siteUrl: data.siteUrl,
          })
        : data.type === 'payment_link'
          ? await sendOrderPaymentLinkEmail({
              toEmail: data.to,
              customerName: data.customerName,
              orderRef: data.orderRef,
              itemsSummary: data.itemsSummary || 'Studio Order',
              totalAmountInr: data.totalAmountInr,
              payableAmountInr: data.payableAmountInr,
              purpose: data.purpose,
              paymentUrl: data.paymentUrl,
              portalUrl: data.portalUrl,
            })
          : await sendCustomerPaymentVerifiedEmail({
              toEmail: data.to,
              customerName: data.customerName,
              orderRef: data.orderRef,
              amountInr: data.amountInr,
              totalInr: data.totalInr,
              outstandingInr: data.outstandingInr,
              utrOrPaymentId: data.utrOrPaymentId,
              siteUrl: data.siteUrl,
            });

    const statusCode =
      res.status === 'skipped_mailer_not_configured' ? 503 : res.sent ? 200 : 502;
    return emailJsonResponse({ ok: res.sent, ...res, provider }, request, {
      status: statusCode,
    });
  } catch (err) {
    console.error('POST /api/email/template error:', err);
    return emailJsonResponse(
      { ok: false, error: 'Unable to send template email.' },
      request,
      { status: 500 }
    );
  }
}
