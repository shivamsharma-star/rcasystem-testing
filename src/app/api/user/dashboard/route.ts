import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { verifySignedInUserFromRequest } from '@/lib/firebase/admin';
import {
  getAllCatalogueData,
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

  const [profile, enquiries, workshopRegistrations, orders, catalogue] = await Promise.all([
    getUserProfile(actor.uid),
    listEnquiriesForUser(actor.uid, actor.email),
    listWorkshopRegistrationsForUser(actor.uid, actor.email),
    listOrdersForUser(actor.uid, actor.email),
    getAllCatalogueData(false),
  ]);

  const ordersWithPayments = await Promise.all(
    orders.map(async (order) => ({
      ...order,
      payments: await listOrderPayments(order.id),
    }))
  );

  const favIds = new Set(profile?.favorites || []);
  const favoriteArtworks = catalogue.artworks.filter((a) => favIds.has(a.id));

  return NextResponse.json(
    {
      profile,
      enquiries,
      workshopRegistrations,
      orders: ordersWithPayments,
      favoriteArtworks,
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
