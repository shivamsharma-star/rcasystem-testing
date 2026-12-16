import { NextResponse } from 'next/server';
import { subscriberSchema } from '@/lib/validators';
import { unsubscribeEmail, upsertSubscriber } from '@/lib/firebase/repository';
import { verifySignedInUserFromRequest } from '@/lib/firebase/admin';

export async function POST(request: Request) {
  try {
    const signedInUser = await verifySignedInUserFromRequest(request);
    if (!signedInUser) {
      return NextResponse.json(
        { error: 'Please sign in with Google to join the preview notification list.' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const parsed = subscriberSchema.safeParse({
      ...body,
      email: signedInUser.email || body.email,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    await upsertSubscriber(parsed.data.email, parsed.data.artworkOrThemeSlug);
    return NextResponse.json({
      ok: true,
      message: 'Thank you. We will notify you when this collection opens.',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to save subscription' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as { email?: string };
    if (!body.email || !body.email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required' }, { status: 400 });
    }
    const found = await unsubscribeEmail(body.email);
    return NextResponse.json({
      ok: true,
      message: found
        ? 'You have been unsubscribed from collection announcements.'
        : 'Email not found on active notification lists (no further emails will be sent).',
    });
  } catch {
    return NextResponse.json({ error: 'Unable to unsubscribe' }, { status: 500 });
  }
}
