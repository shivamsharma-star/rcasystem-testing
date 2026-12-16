import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { getAdminAuth, isFirebaseAdminConfigured, verifyStaffFromRequest } from '@/lib/firebase/admin';
import { isGoogleDriveConfiguredAsync } from '@/lib/google/drive';
import { isRazorpayConfigured } from '@/lib/payments/razorpay';
import {
  sendBulkStudioEmails,
  sendCustomerPaymentVerifiedEmail,
  sendOrderPaymentLinkEmail,
} from '@/lib/email/welcome';
import {
  createOrder,
  deleteArtwork,
  deleteCity,
  deleteCustomCategory,
  deleteGroup,
  deleteJournalPost,
  deleteSubtype,
  deleteTheme,
  deleteWorkshopEvent,
  getAllCatalogueData,
  getJournalPosts,
  getOrderById,
  getSiteSettings,
  getWorkshopsData,
  hydrateOrderInLocalStore,
  listContactMessages,
  listEnquiries,
  listMediaAssets,
  listOrderAuditLogs,
  listOrderPayments,
  listOrders,
  listUsers,
  listWorkshopRegistrations,
  markPaymentAndRecomputeOrder,
  saveArtwork,
  saveCity,
  saveCustomCategory,
  saveGroup,
  saveJournalPost,
  saveSiteSettings,
  saveSizes,
  saveSubtype,
  saveTheme,
  saveWorkshopConfig,
  saveWorkshopEvent,
  seedAllDataToFirestore,
  updateContactMessageStatus,
  updateEnquiryStatus,
  updateOrderDetails,
  updateUserAdminAccess,
  updateWorkshopRegistrationStatus,
} from '@/lib/firebase/repository';
import type {
  ArtworkRecord,
  CityRecord,
  ContactMessageStatus,
  CustomCategoryRecord,
  EnquiryRecord,
  GroupRecord,
  JournalPostRecord,
  MasterSize,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  SiteSettingsHome,
  SubtypeRecord,
  ThemeRecord,
  WorkshopConfig,
  WorkshopEventRecord,
  WorkshopRegistrationStatus,
} from '@/types/rca';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  try {
    const actor = await verifyStaffFromRequest(request);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { resource } = await params;
    if (resource !== 'overview') {
      return NextResponse.json({ error: 'Unknown resource' }, { status: 404 });
    }

    const [
      catalogue,
      workshops,
      workshopRegistrations,
      contactMessages,
      journal,
      siteSettings,
      enquiries,
      ordersRaw,
      users,
      mediaAssets,
    ] = await Promise.all([
      getAllCatalogueData(true),
      getWorkshopsData(true),
      listWorkshopRegistrations(),
      listContactMessages(),
      getJournalPosts(true),
      getSiteSettings(),
      listEnquiries(),
      listOrders(),
      listUsers(),
      listMediaAssets(),
    ]);

    const orders = await Promise.all(
      ordersRaw.map(async (order) => ({
        ...order,
        payments: await listOrderPayments(order.id),
        audit: await listOrderAuditLogs(order.id),
      }))
    );

    const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
    const googleDriveReady = await isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken);

    return NextResponse.json(
      {
        actor,
        integrations: {
          firebaseAdmin: isFirebaseAdminConfigured,
          googleDrive: googleDriveReady,
          razorpay: isRazorpayConfigured,
          mailer: Boolean(
            process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS)
          ),
        },
        catalogue,
        workshops,
        workshopRegistrations,
        contactMessages,
        journal,
        siteSettings,
        enquiries,
        orders,
        users,
        mediaAssets,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        },
      }
    );
  } catch (err: unknown) {
    console.error('GET /api/admin/[resource] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin overview failed' },
      { status: 500 }
    );
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  try {
    const actor = await verifyStaffFromRequest(request);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { resource } = await params;
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;

    if (resource === 'orders') {
      const order = await createOrder({
        enquiryId: (body.enquiryId as string) || null,
        workshopRegistrationId: (body.workshopRegistrationId as string) || null,
        userId: (body.userId as string) || null,
        customerName: String(body.customerName || ''),
        customerEmail: body.customerEmail ? String(body.customerEmail) : undefined,
        instagramId: String(body.instagramId || 'N/A'),
        whatsappNumber: String(body.whatsappNumber || ''),
        deliveryName: String(body.deliveryName || ''),
        deliveryAddress: String(body.deliveryAddress || ''),
        pincode: String(body.pincode || ''),
        city: String(body.city || ''),
        state: String(body.state || ''),
        deliveryPhone: String(body.deliveryPhone || ''),
        items: (body.items as Omit<OrderLineItem, 'lineTotalInr'>[]) || [],
        shippingInr: Number(body.shippingInr || 0),
        discountInr: Number(body.discountInr || 0),
        notes: String(body.notes || ''),
        actorEmail: actor.email,
      });
      const originHeader = request.headers.get('origin');
      const siteUrl = (originHeader || process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(
        /\/$/,
        ''
      );
      const portalUrl = `${siteUrl}/pay/${order.orderRef}`;
      let emailResult: { sent: boolean; status: string } | null = null;

      const siteSettings = await getSiteSettings();
      const allowOrderEmail = siteSettings.notificationSettings?.emailUserOnOrderCreated !== false;
      if (!body.skipOrderEmail && allowOrderEmail && order.customerEmail) {
        const itemsSummary = order.items
          .map((it) => `${it.artworkName} (${it.sizeInches}) × ${it.quantity}`)
          .join(', ');
        emailResult = await sendOrderPaymentLinkEmail({
          toEmail: order.customerEmail,
          customerName: order.customerName,
          orderRef: order.orderRef,
          itemsSummary,
          totalAmountInr: order.totalInr,
          payableAmountInr: order.totalInr,
          purpose: 'order',
          paymentUrl: portalUrl,
          portalUrl,
        }).catch(() => ({ sent: false, status: 'email_error' }));
      }

      return NextResponse.json({ order, portalUrl, emailResult }, { status: 201 });
    }

    if (resource === 'payments-approve') {
      const orderId = String(body.orderId || '');
      const paymentId = String(body.paymentId || '');
      const verificationNote = body.verificationNote ? String(body.verificationNote).trim() : '';
      const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      if (body.orderSnapshot) {
        hydrateOrderInLocalStore(body.orderSnapshot as OrderRecord);
      }
      const order = await getOrderById(orderId, bearerToken);
      if (!order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }
      const result = await markPaymentAndRecomputeOrder({
        orderId,
        paymentId,
        status: 'paid',
        manuallyVerified: true,
        verifiedByEmail: actor.email,
        verificationNote: verificationNote || 'Transaction ID & timestamp verified by admin',
        auditAction: 'manual_upi_approved',
        auditDetails: `Transaction ID & time verified by ${actor.email}${verificationNote ? ` — ${verificationNote}` : ''}`,
      });
      const siteSettings = await getSiteSettings();
      const allowVerifiedEmail = siteSettings.notificationSettings?.emailUserOnPaymentVerified !== false;
      if (allowVerifiedEmail && result?.order && result?.payment && result.order.customerEmail) {
        const originHeader = request.headers.get('origin');
        const siteUrl = (
          originHeader ||
          process.env.NEXT_PUBLIC_SITE_URL ||
          'http://localhost:3000'
        ).replace(/\/$/, '');
        await sendCustomerPaymentVerifiedEmail({
          toEmail: result.order.customerEmail,
          customerName: result.order.customerName,
          orderRef: result.order.orderRef,
          amountInr: result.payment.amountInr,
          totalInr: result.order.totalInr,
          outstandingInr: result.order.outstandingInr,
          utrOrPaymentId: result.payment.utrNumber || result.payment.id,
          siteUrl,
        }).catch(() => {});
      }
      return NextResponse.json({ result });
    }

    if (resource === 'payments-reject') {
      const orderId = String(body.orderId || '');
      const paymentId = String(body.paymentId || '');
      const rejectedReason = String(body.rejectedReason || 'Transaction ID / time did not match bank statement').trim();
      const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      if (body.orderSnapshot) {
        hydrateOrderInLocalStore(body.orderSnapshot as OrderRecord);
      }
      const order = await getOrderById(orderId, bearerToken);
      if (!order) {
        return NextResponse.json({ error: 'Order not found' }, { status: 404 });
      }
      const result = await markPaymentAndRecomputeOrder({
        orderId,
        paymentId,
        status: 'failed',
        manuallyVerified: false,
        verifiedByEmail: actor.email,
        rejectedReason,
        auditAction: 'manual_upi_rejected',
        auditDetails: `Marked mismatch/rejected by ${actor.email}: ${rejectedReason}`,
      });
      return NextResponse.json({ result });
    }

    if (resource === 'enquiries') {
      await updateEnquiryStatus(
        String(body.id || ''),
        body.status as EnquiryRecord['status']
      );
      return NextResponse.json({ ok: true });
    }

    if (resource === 'workshop-registrations') {
      await updateWorkshopRegistrationStatus(
        String(body.id || ''),
        body.status as WorkshopRegistrationStatus
      );
      return NextResponse.json({ ok: true });
    }

    if (resource === 'contact-messages') {
      await updateContactMessageStatus(
        String(body.id || ''),
        body.status as ContactMessageStatus
      );
      return NextResponse.json({ ok: true });
    }

    if (resource === 'catalogue') {
      const kind = String(body.kind || '');
      if (kind === 'artwork') {
        await saveArtwork(body.data as ArtworkRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'theme') {
        await saveTheme(body.data as ThemeRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'group') {
        await saveGroup(body.data as GroupRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'custom_category') {
        await saveCustomCategory(body.data as CustomCategoryRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'subtype') {
        await saveSubtype(body.data as SubtypeRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'sizes') {
        await saveSizes(body.data as MasterSize[]);
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ error: 'Unknown catalogue kind' }, { status: 400 });
    }

    if (resource === 'workshops') {
      const kind = String(body.kind || '');
      if (kind === 'event') {
        await saveWorkshopEvent(body.data as WorkshopEventRecord);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'config') {
        await saveWorkshopConfig(body.data as WorkshopConfig);
        return NextResponse.json({ ok: true });
      }
      if (kind === 'city') {
        await saveCity(body.data as CityRecord);
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ error: 'Unknown workshops kind' }, { status: 400 });
    }

    if (resource === 'journal') {
      const post = (body.data ?? body) as JournalPostRecord;
      if (!post?.id) {
        return NextResponse.json({ error: 'Journal post data with id is required' }, { status: 400 });
      }
      await saveJournalPost(post);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'settings') {
      await saveSiteSettings(body.data as SiteSettingsHome);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'roles') {
      const uid = body.uid ? String(body.uid) : '';
      const email = String(body.email || '').trim().toLowerCase();
      const isAdmin = Boolean(body.isAdmin);
      const role = isAdmin ? 'owner' : 'customer';

      const adminAuth = getAdminAuth();
      let targetUid = uid;
      if (!targetUid && email && adminAuth) {
        const userRecord = await adminAuth.getUserByEmail(email);
        targetUid = userRecord.uid;
      }
      if (!targetUid && email) {
        const allUsers = await listUsers();
        const found = allUsers.find((u) => u.email.toLowerCase() === email);
        if (found) targetUid = found.uid;
      }

      if (!targetUid) {
        return NextResponse.json({ error: 'User UID or registered email is required' }, { status: 400 });
      }

      const updatedUser = await updateUserAdminAccess({
        uid: targetUid,
        isAdmin,
        role,
      });

      if (adminAuth) {
        try {
          await adminAuth.setCustomUserClaims(targetUid, {
            role: isAdmin ? 'owner' : null,
            isAdmin,
          });
        } catch {
          // Ignore if user only exists in local preview store
        }
      }

      return NextResponse.json({ ok: true, uid: targetUid, user: updatedUser });
    }

    if (resource === 'seed') {
      const result = await seedAllDataToFirestore();
      return NextResponse.json(result);
    }

    if (resource === 'send-email') {
      const recipients = Array.isArray(body.recipients) ? body.recipients.map(String) : [];
      const subject = String(body.subject || '').trim();
      const message = String(body.message || '').trim();
      if (recipients.length === 0 || !subject || !message) {
        return NextResponse.json(
          { error: 'Recipients, subject, and message are required.' },
          { status: 400 }
        );
      }

      const result = await sendBulkStudioEmails({
        recipients,
        subject,
        heading: subject,
        messageBody: message,
      });

      return NextResponse.json({ ok: true, ...result });
    }

    return NextResponse.json({ error: 'Unknown resource' }, { status: 404 });
  } catch (err: unknown) {
    console.error('POST /api/admin/[resource] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Admin action failed' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  try {
    const actor = await verifyStaffFromRequest(request);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { resource } = await params;
    const body = (await request.json().catch(() => ({}))) as { kind?: string; id?: string };
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Item id is required' }, { status: 400 });
    }

    if (resource === 'catalogue') {
      if (body.kind === 'artwork') {
        await deleteArtwork(id);
        return NextResponse.json({ ok: true });
      }
      if (body.kind === 'theme') {
        await deleteTheme(id);
        return NextResponse.json({ ok: true });
      }
      if (body.kind === 'group') {
        await deleteGroup(id);
        return NextResponse.json({ ok: true });
      }
      if (body.kind === 'custom_category') {
        await deleteCustomCategory(id);
        return NextResponse.json({ ok: true });
      }
      if (body.kind === 'subtype') {
        await deleteSubtype(id);
        return NextResponse.json({ ok: true });
      }
      return NextResponse.json({ error: 'Unknown catalogue kind' }, { status: 400 });
    }

    if (resource === 'workshops') {
      if (body.kind === 'city') {
        await deleteCity(id);
        return NextResponse.json({ ok: true });
      }
      await deleteWorkshopEvent(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'journal') {
      await deleteJournalPost(id);
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unsupported DELETE resource' }, { status: 400 });
  } catch (err: unknown) {
    console.error('DELETE /api/admin/[resource] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Delete failed' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ resource: string }> }
) {
  try {
    const actor = await verifyStaffFromRequest(request);
    if (!actor) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { resource } = await params;
    if (resource !== 'orders') {
      return NextResponse.json({ error: 'Unsupported PATCH resource' }, { status: 400 });
    }

    const body = (await request.json()) as {
      orderId: string;
      status?: OrderStatus;
      shippingInr?: number;
      discountInr?: number;
      notes?: string;
      orderSnapshot?: OrderRecord;
    };

    if (body.orderSnapshot) {
      hydrateOrderInLocalStore(body.orderSnapshot);
    }

    const updated = await updateOrderDetails(
      body.orderId,
      {
        status: body.status,
        shippingInr: body.shippingInr,
        discountInr: body.discountInr,
        notes: body.notes,
      },
      actor.email
    );
    if (!updated) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json({ order: updated });
  } catch (err: unknown) {
    console.error('PATCH /api/admin/[resource] error:', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Order update failed' },
      { status: 500 }
    );
  }
}
