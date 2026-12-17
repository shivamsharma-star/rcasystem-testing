import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { isFirebaseAdminConfigured, verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import {
  getArtworksByIds,
  getUserProfile,
  listEnquiriesForUser,
  listOrderPayments,
  listOrdersForUser,
  listWorkshopRegistrationsForUser,
  updateUserSelfProfile,
} from '@/lib/firebase/repository';

export async function GET(request: Request) {
  const actor = await verifySignedInUserFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const [profile, enquiries, workshopRegistrations, orders] = await Promise.all([
    getUserProfile(actor.uid),
    listEnquiriesForUser(actor.uid, actor.email),
    listWorkshopRegistrationsForUser(actor.uid, actor.email),
    listOrdersForUser(actor.uid, actor.email),
  ]);

  const [ordersWithPayments, favoriteArtworks] = await Promise.all([
    Promise.all(
      orders.map(async (order) => ({
        ...order,
        payments: await listOrderPayments(order.id),
      }))
    ),
    getArtworksByIds(profile?.favorites || []),
  ]);

  return NextResponse.json(
    {
      profile,
      enquiries,
      workshopRegistrations,
      orders: ordersWithPayments,
      favoriteArtworks,
      firebaseAdmin: isFirebaseAdminConfigured,
    },
    {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
      },
    }
  );
}

export async function PATCH(request: Request) {
  const actor = await verifySignedInUserFromRequest(request);
  if (!actor) {
    return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  }

  const body = (await request.json()) as {
    displayName?: string;
    whatsappNumber?: string;
    instagramId?: string;
    defaultAddress?: {
      deliveryAddress?: string;
      pincode?: string;
      city?: string;
      state?: string;
    };
    favorites?: string[];
    toggleFavoriteId?: string;
    addFcmToken?: string;
  };

  const updated = await updateUserSelfProfile(actor.uid, {
    ...body,
    email: actor.email,
  });
  return NextResponse.json({ profile: updated });
}
