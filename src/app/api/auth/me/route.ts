import { NextResponse } from 'next/server';
import { resolveUserAccess, verifySignedInUserFromRequest } from '@/lib/firebase/admin';

export async function GET(request: Request) {
  const verified = await verifySignedInUserFromRequest(request);
  if (!verified) {
    return NextResponse.json({ role: 'customer', isAdmin: false, authenticated: false });
  }

  const access = await resolveUserAccess(
    { uid: verified.uid, email: verified.email, role: verified.claims?.role },
    verified.token
  );

  return NextResponse.json({
    authenticated: true,
    uid: verified.uid,
    email: verified.email || null,
    isAdmin: access.isAdmin,
    role: access.role,
  });
}
