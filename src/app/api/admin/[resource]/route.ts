import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
import { getAdminAuth, isFirebaseAdminConfigured, verifyStaffFromRequest } from '@/lib/firebase/admin';
import { isGoogleDriveConfiguredAsync } from '@/lib/google/drive';
import { isRazorpayConfiguredAsync } from '@/lib/payments/razorpay';
import { workshopEventSchema } from '@/lib/validators';
import {
  sendBulkStudioEmails,
  sendCustomerPaymentVerifiedEmail,
  sendOrderPaymentLinkEmail,
} from '@/lib/email/welcome';
import {
  createOrder,
  deleteArtwork,
  deleteCity,
  deleteContactMessage,
  deleteCustomCategory,
  deleteEnquiry,
  deleteGroup,
  deleteJournalPost,
  deleteOrder,
  deleteSubtype,
  deleteTheme,
  deleteWorkshopEvent,
  deleteWorkshopRegistration,
  getAdminDashboardSummary,
  getAllCatalogueData,
  getCatalogueParts,
  getJournalPosts,
  getOrderById,
  getRawStoredSiteSettings,
  getSiteSettings,
  getUseDefaultSettingsRule,
  getWorkshopsData,
  getWorkshopsParts,
  hydrateOrderInLocalStore,
  listAdminUsers,
  listContactMessages,
  listEnquiries,
  listMediaAssets,
  listOrderAuditLogs,
  listOrdersWithPayments,
  listUsers,
  listWorkshopRegistrations,
  markPaymentAndRecomputeOrder,
  saveArtwork,
  saveCity,
  saveCustomCategory,
  saveGroup,
  saveJournalPost,
  saveSiteSettings,
  saveSiteSettingsSection,
  saveSizes,
  saveSubtype,
  saveTheme,
  saveWorkshopConfig,
  saveWorkshopEvent,
  seedAllDataToFirestore,
  updateContactMessageStatus,
  updateEnquiryStatus,
  updateOrderDetails,
  updateSiteSettingsToggles,
  updateUserAdminAccess,
  updateWorkshopRegistrationStatus,
  type CataloguePart,
  type SettingsToggleFlags,
  type WorkshopPart,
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
    const noStoreHeaders = {
      'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
    };

    if (resource === 'dashboard') {
      const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
      const [summary, googleDriveReady, razorpayReady] = await Promise.all([
        getAdminDashboardSummary(),
        isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken),
        isRazorpayConfiguredAsync(bearerToken),
      ]);
      return NextResponse.json(
        {
          actor,
          integrations: {
            firebaseAdmin: isFirebaseAdminConfigured,
            googleDrive: googleDriveReady,
            razorpay: razorpayReady,
            mailer: Boolean(
              process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS)
            ),
          },
          useDefaultSettingsRule: getUseDefaultSettingsRule(),
          counts: summary.counts,
          orders: summary.orders.map((o) => ({ ...o, payments: [], audit: [] })),
        },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'enquiries') {
      return NextResponse.json(
        { actor, enquiries: await listEnquiries() },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'workshop-registrations') {
      const [workshopRegistrations, workshops] = await Promise.all([
        listWorkshopRegistrations(),
        getWorkshopsParts(['events'], true),
      ]);
      return NextResponse.json(
        { actor, workshopRegistrations, workshops },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'contact-messages') {
      return NextResponse.json(
        { contactMessages: await listContactMessages() },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'orders') {
      return NextResponse.json(
        { actor, orders: await listOrdersWithPayments() },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'order-audit') {
      const url = new URL(request.url);
      const orderId = url.searchParams.get('orderId') || '';
      if (!orderId) {
        return NextResponse.json({ error: 'orderId is required' }, { status: 400 });
      }
      return NextResponse.json(
        { audit: await listOrderAuditLogs(orderId) },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'catalogue') {
      const url = new URL(request.url);
      const partsParam = url.searchParams.get('parts');
      if (partsParam) {
        const validParts: CataloguePart[] = [
          'artworks',
          'groups',
          'themes',
          'subtypes',
          'custom_categories',
          'sizes',
        ];
        const parts = partsParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is CataloguePart => validParts.includes(s as CataloguePart));
        if (parts.length > 0) {
          return NextResponse.json(
            { catalogue: await getCatalogueParts(parts, true), partialCatalogue: true },
            { headers: noStoreHeaders }
          );
        }
      }
      return NextResponse.json(
        { catalogue: await getAllCatalogueData(true) },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'journal') {
      return NextResponse.json(
        { journal: await getJournalPosts(true) },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'workshops') {
      const url = new URL(request.url);
      const partsParam = url.searchParams.get('parts');
      if (partsParam) {
        const validParts: WorkshopPart[] = ['events', 'cities', 'config'];
        const parts = partsParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is WorkshopPart => validParts.includes(s as WorkshopPart));
        if (parts.length > 0) {
          return NextResponse.json(
            { workshops: await getWorkshopsParts(parts, true), partialWorkshops: true },
            { headers: noStoreHeaders }
          );
        }
      }
      return NextResponse.json(
        { workshops: await getWorkshopsData(true) },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'users') {
      return NextResponse.json(
        { users: await listUsers() },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'settings') {
      const url = new URL(request.url);
      const includeAdmins = url.searchParams.get('includeAdmins') === '1';
      const [rawSettings, effectiveSettings, adminUsers] = await Promise.all([
        getRawStoredSiteSettings(),
        getSiteSettings(),
        includeAdmins ? listAdminUsers() : Promise.resolve(undefined),
      ]);
      return NextResponse.json(
        {
          siteSettings: rawSettings,
          effectiveSiteSettings: effectiveSettings,
          useDefaultSettingsRule: effectiveSettings.useDefaultSettingsRule !== false,
          useHardcodedAbout: effectiveSettings.useHardcodedAbout !== false,
          useHardcodedReels: effectiveSettings.useHardcodedReels !== false,
          useHardcodedJournalCopy: effectiveSettings.useHardcodedJournalCopy !== false,
          useHardcodedHero: effectiveSettings.useHardcodedHero !== false,
          useHardcodedVisualizer: effectiveSettings.useHardcodedVisualizer !== false,
          useHardcodedCustomArtworks: effectiveSettings.useHardcodedCustomArtworks === true,
          useHardcodedCatalogue: effectiveSettings.useHardcodedCatalogue === true,
          ...(adminUsers ? { adminUsers } : {}),
        },
        { headers: noStoreHeaders }
      );
    }

    if (resource === 'media-assets') {
      const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
      const [mediaAssets, googleDriveReady] = await Promise.all([
        listMediaAssets(),
        isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken),
      ]);
      return NextResponse.json(
        {
          mediaAssets,
          googleDrive: googleDriveReady,
        },
        { headers: noStoreHeaders }
      );
    }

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
      orders,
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
      listOrdersWithPayments(),
      listUsers(),
      listMediaAssets(),
    ]);

    const bearerToken = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    const googleAccessToken = request.headers.get('x-google-drive-token') || undefined;
    const [googleDriveReady, razorpayReady] = await Promise.all([
      isGoogleDriveConfiguredAsync(bearerToken, googleAccessToken),
      isRazorpayConfiguredAsync(bearerToken),
    ]);

    return NextResponse.json(
      {
        actor,
        integrations: {
          firebaseAdmin: isFirebaseAdminConfigured,
          googleDrive: googleDriveReady,
          razorpay: razorpayReady,
          mailer: Boolean(
            process.env.RESEND_API_KEY || (process.env.SMTP_USER && process.env.SMTP_PASS)
          ),
        },
        useDefaultSettingsRule: getUseDefaultSettingsRule(),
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
      { headers: noStoreHeaders }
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
        const raw = (body.data || {}) as Partial<WorkshopEventRecord>;
        const parsed = workshopEventSchema.safeParse({
          ...raw,
          startDate: (raw.startDate || raw.date || '').trim(),
          endDate: raw.endDate ? raw.endDate.trim() : undefined,
        });
        if (!parsed.success) {
          const msg = parsed.error.issues[0]?.message || 'Invalid workshop event data';
          return NextResponse.json({ error: msg }, { status: 400 });
        }
        const normalizedEnd = parsed.data.endDate || parsed.data.startDate;
        await saveWorkshopEvent({
          ...(raw as WorkshopEventRecord),
          date: parsed.data.startDate,
          startDate: parsed.data.startDate,
          endDate: normalizedEnd,
        });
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
      const mode = String(body.mode || '');
      if (mode === 'toggles' && body.toggles && typeof body.toggles === 'object') {
        await updateSiteSettingsToggles(body.toggles as Partial<SettingsToggleFlags>);
      } else if (mode === 'section' && body.patch && typeof body.patch === 'object') {
        await saveSiteSettingsSection(body.patch as Partial<SiteSettingsHome>);
      } else {
        const useDefaultRule =
          typeof body.useDefaultSettingsRule === 'boolean'
            ? body.useDefaultSettingsRule
            : (body.data as SiteSettingsHome | undefined)?.useDefaultSettingsRule;
        const preserveToggles = Boolean(body.preserveToggles);
        await saveSiteSettings(
          (body.data || {}) as SiteSettingsHome,
          preserveToggles
            ? { preserveToggles: true }
            : useDefaultRule === true
            ? { resetToDefaultRule: true }
            : { resetToDefaultRule: false }
        );
      }
      const [rawSettings, effectiveSettings] = await Promise.all([
        getRawStoredSiteSettings(),
        getSiteSettings(),
      ]);
      return NextResponse.json({
        ok: true,
        useDefaultSettingsRule: effectiveSettings.useDefaultSettingsRule !== false,
        useHardcodedAbout: effectiveSettings.useHardcodedAbout !== false,
        useHardcodedReels: effectiveSettings.useHardcodedReels !== false,
        useHardcodedJournalCopy: effectiveSettings.useHardcodedJournalCopy !== false,
        useHardcodedHero: effectiveSettings.useHardcodedHero !== false,
        useHardcodedVisualizer: effectiveSettings.useHardcodedVisualizer !== false,
        useHardcodedCustomArtworks: effectiveSettings.useHardcodedCustomArtworks === true,
        useHardcodedCatalogue: effectiveSettings.useHardcodedCatalogue === true,
        siteSettings: rawSettings,
        effectiveSiteSettings: effectiveSettings,
      });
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

      if (result.status === 'skipped_mailer_not_configured') {
        return NextResponse.json(
          {
            ok: false,
            ...result,
            error: 'Mailer is not configured (set SMTP_USER/SMTP_PASS or RESEND_API_KEY).',
          },
          { status: 503 }
        );
      }

      if (result.sentCount === 0) {
        return NextResponse.json(
          {
            ok: false,
            ...result,
            error: result.error || `Failed to send email (${result.status}).`,
          },
          { status: 502 }
        );
      }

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

    if (resource === 'contact-messages') {
      await deleteContactMessage(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'enquiries') {
      if (actor.role !== 'owner') {
        return NextResponse.json(
          { error: 'Only full admins can delete enquiries.' },
          { status: 403 }
        );
      }
      await deleteEnquiry(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'workshop-registrations') {
      if (actor.role !== 'owner') {
        return NextResponse.json(
          { error: 'Only full admins can delete workshop registrations.' },
          { status: 403 }
        );
      }
      await deleteWorkshopRegistration(id);
      return NextResponse.json({ ok: true });
    }

    if (resource === 'orders') {
      if (actor.role !== 'owner') {
        return NextResponse.json(
          { error: 'Only full admins can delete orders.' },
          { status: 403 }
        );
      }
      await deleteOrder(id);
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
