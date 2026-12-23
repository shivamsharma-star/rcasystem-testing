import { z } from 'zod';
import {
  authorizeEmailRequest,
  emailJsonResponse,
  emailOptionsResponse,
} from '@/lib/email/apiAuth';
import {
  getEmailMailerProvider,
  isEmailMailerConfigured,
  sendBulkStudioEmails,
} from '@/lib/email/welcome';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const emailAddressSchema = z.string().trim().email('Invalid recipient email address');

const sendEmailSchema = z
  .object({
    to: z.union([emailAddressSchema, z.array(emailAddressSchema)]).optional(),
    recipients: z.array(emailAddressSchema).optional(),
    subject: z.string().trim().min(1, 'Subject is required').max(200),
    heading: z.string().trim().max(200).optional(),
    message: z.string().max(20000).optional(),
    html: z.string().max(100000).optional(),
    replyTo: emailAddressSchema.optional(),
  })
  .superRefine((data, ctx) => {
    const toList = data.to ? (Array.isArray(data.to) ? data.to : [data.to]) : [];
    const recipientList = data.recipients || [];
    if (toList.length === 0 && recipientList.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide at least one recipient in `to` or `recipients`.',
        path: ['to'],
      });
    }
    const hasMessage = Boolean(data.message && data.message.trim().length > 0);
    const hasHtml = Boolean(data.html && data.html.trim().length > 0);
    if (!hasMessage && !hasHtml) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Provide either `message` or `html`.',
        path: ['message'],
      });
    }
  });

export async function OPTIONS(request: Request) {
  return emailOptionsResponse(request);
}

export async function GET(request: Request) {
  const provider = getEmailMailerProvider();
  return emailJsonResponse(
    {
      ok: true,
      configured: isEmailMailerConfigured(),
      provider,
      routes: {
        send: 'POST /api/email/send',
        template: 'POST /api/email/template',
      },
    },
    request
  );
}

export async function POST(request: Request) {
  const auth = await authorizeEmailRequest(request);
  if (!auth.authorized) {
    return emailJsonResponse(
      {
        ok: false,
        error: 'Unauthorized. Pass a valid x-api-key (MAIL_API_KEY) or admin Firebase ID token.',
      },
      request,
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return emailJsonResponse({ ok: false, error: 'Invalid JSON request body.' }, request, {
      status: 400,
    });
  }

  const parsed = sendEmailSchema.safeParse(body);
  if (!parsed.success) {
    return emailJsonResponse(
      {
        ok: false,
        error: parsed.error.errors[0]?.message || 'Invalid email request payload.',
      },
      request,
      { status: 400 }
    );
  }

  const toList = parsed.data.to
    ? Array.isArray(parsed.data.to)
      ? parsed.data.to
      : [parsed.data.to]
    : [];
  const allRecipients = [...toList, ...(parsed.data.recipients || [])];

  try {
    const result = await sendBulkStudioEmails({
      recipients: allRecipients,
      subject: parsed.data.subject,
      heading: parsed.data.heading || parsed.data.subject,
      messageBody: parsed.data.message || '',
      rawHtml: parsed.data.html,
      replyTo: parsed.data.replyTo,
    });

    const provider = getEmailMailerProvider();
    if (result.status === 'skipped_mailer_not_configured') {
      return emailJsonResponse(
        {
          ok: false,
          sent: false,
          ...result,
          provider,
          error: 'Email mailer is not configured on the server.',
        },
        request,
        { status: 503 }
      );
    }

    if (result.sentCount === 0) {
      return emailJsonResponse(
        {
          ok: false,
          sent: false,
          ...result,
          provider,
          error: 'Failed to send email via configured provider.',
        },
        request,
        { status: 502 }
      );
    }

    return emailJsonResponse(
      {
        ok: true,
        sent: true,
        ...result,
        provider,
      },
      request
    );
  } catch (err) {
    console.error('POST /api/email/send error:', err);
    return emailJsonResponse(
      { ok: false, error: 'Unable to process email send request.' },
      request,
      { status: 500 }
    );
  }
}
