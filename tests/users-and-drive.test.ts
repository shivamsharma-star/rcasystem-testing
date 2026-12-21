import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createContactMessage,
  createEnquiry,
  createOrder,
  createWorkshopRegistration,
  deleteArtwork,
  deleteContactMessage,
  getAdminDashboardSummary,
  getAllCatalogueData,
  getCatalogueNavData,
  getCatalogueParts,
  getJournalPosts,
  getOrderByRef,
  getRawStoredSiteSettings,
  getSiteSettings,
  getUseDefaultSettingsRule,
  getUserProfile,
  getWorkshopsData,
  getWorkshopsParts,
  listContactMessages,
  listEnquiries,
  listEnquiriesForUser,
  listOrders,
  listWorkshopRegistrations,
  saveArtwork,
  saveGroup,
  saveJournalPost,
  saveSiteSettings,
  saveSiteSettingsSection,
  saveSizes,
  saveTheme,
  saveWorkshopConfig,
  seedAllDataToFirestore,
  updateContactMessageStatus,
  updateSiteSettingsToggles,
  updateUserAdminAccess,
  updateUserSelfProfile,
  updateWorkshopRegistrationStatus,
  upsertUserOnSignIn,
} from '../src/lib/firebase/repository';
import { SEED_SITE_SETTINGS } from '../src/data/seed';

const LOCAL_STORE = path.join(process.cwd(), '.rca-local-store.json');

test('upsertUserOnSignIn creates new user in store and updateUserAdminAccess toggles isAdmin', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    const first = await upsertUserOnSignIn({
      uid: 'uid_test_1',
      email: 'collector@example.com',
      displayName: 'Test Collector',
      allowlistedAdmin: false,
    });
    assert.equal(first.isNewUser, true);
    assert.equal(first.profile.isAdmin, false);
    assert.equal(first.profile.role, 'customer');

    const second = await upsertUserOnSignIn({
      uid: 'uid_test_1',
      email: 'collector@example.com',
      displayName: 'Test Collector',
      allowlistedAdmin: false,
    });
    assert.equal(second.isNewUser, false);

    const promoted = await updateUserAdminAccess({
      uid: 'uid_test_1',
      isAdmin: true,
      role: 'editor',
    });
    assert.equal(promoted?.isAdmin, true);
    assert.equal(promoted?.role, 'editor');

    const fetched = await getUserProfile('uid_test_1');
    assert.equal(fetched?.isAdmin, true);

    const selfUpdated = await updateUserSelfProfile('uid_test_1', {
      whatsappNumber: '+91 9876543210',
      toggleFavoriteId: 'lotus-pond-signature',
    });
    assert.equal(selfUpdated?.whatsappNumber, '+91 9876543210');
    assert.deepEqual(selfUpdated?.favorites, ['lotus-pond-signature']);

    const toggledOff = await updateUserSelfProfile('uid_test_1', {
      toggleFavoriteId: 'lotus-pond-signature',
    });
    assert.deepEqual(toggledOff?.favorites, []);

    const explicitFavs = await updateUserSelfProfile('uid_test_1', {
      favorites: ['lotus-pond-signature', 'ocean-serenity-shore'],
    });
    assert.deepEqual(explicitFavs?.favorites, ['lotus-pond-signature', 'ocean-serenity-shore']);

    // Subsequent sign-in must preserve favorites instead of wiping them
    const relogin = await upsertUserOnSignIn({
      uid: 'uid_test_1',
      email: 'collector@example.com',
      displayName: 'Test Collector',
      allowlistedAdmin: false,
    });
    assert.deepEqual(relogin.profile.favorites, ['lotus-pond-signature', 'ocean-serenity-shore']);

    const userEnqs = await listEnquiriesForUser('uid_test_1', 'collector@example.com');
    assert.equal(Array.isArray(userEnqs), true);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('catalogue enquiries, workshop registrations, and contact messages stay cleanly separated', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    await createEnquiry({
      type: 'order_request',
      userId: 'uid_cat_1',
      customerName: 'Aarav',
      instagramId: '@aarav',
      whatsappNumber: '+91 9876543210',
      email: 'aarav@example.com',
      deliveryName: 'Aarav',
      deliveryAddress: '12 MG Road, Bengaluru',
      pincode: '560001',
      city: 'Bengaluru',
      state: 'Karnataka',
      deliveryPhone: '+91 9876543210',
      items: [
        {
          artworkId: 'lotus-pond-signature',
          artworkName: 'Lotus Pond',
          themeName: 'Lotus Pond',
          variantId: 'v1',
          sizeInches: '24 x 36 in',
          quantity: 1,
        },
      ],
      customizationNotes: 'Gold rim',
      expectedDeliveryDate: 'N/A',
      consentGiven: true,
    });

    const wsReg = await createWorkshopRegistration({
      userId: 'uid_cat_1',
      eventId: 'ws_1',
      eventTitle: 'Mumbai Resin Workshop',
      workshopType: 'offline',
      city: 'Mumbai',
      eventDate: '2026-12-28',
      customerName: 'Aarav',
      email: 'aarav@example.com',
      whatsappNumber: '+91 9876543210',
      notes: '1 seat',
    });

    const cMsg = await createContactMessage({
      userId: 'uid_cat_1',
      customerName: 'Aarav',
      email: 'aarav@example.com',
      whatsappNumber: '+91 9876543210',
      subject: 'Custom wall enquiry',
      message: 'Need a 48 x 36 inch artwork.',
      emailSent: false,
      emailStatus: 'skipped_mailer_not_configured',
    });

    const enquiries = await listEnquiries();
    const wsRegs = await listWorkshopRegistrations();
    const contacts = await listContactMessages();

    assert.equal(enquiries.length, 1);
    assert.equal(enquiries[0].type, 'order_request');
    assert.equal(wsRegs.length, 1);
    assert.equal(wsRegs[0].eventTitle, 'Mumbai Resin Workshop');
    assert.equal(contacts.length, 1);
    assert.equal(contacts[0].subject, 'Custom wall enquiry');

    await updateWorkshopRegistrationStatus(wsReg.id, 'confirmed');
    await updateContactMessageStatus(cMsg.id, 'replied');

    assert.equal((await listWorkshopRegistrations())[0].status, 'confirmed');
    assert.equal((await listContactMessages())[0].status, 'replied');

    await deleteContactMessage(cMsg.id);
    assert.equal((await listContactMessages()).length, 0);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('catalogue, site settings, journal, and workshops edits persist and are not overwritten by seed', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    const initialCat = await getAllCatalogueData(true);
    const firstArt = structuredClone(initialCat.artworks[0]);
    firstArt.name = 'Updated Lotus Sanctuary';
    firstArt.shortDescription = 'Edited description that must persist';
    await saveArtwork(firstArt);

    const firstGroup = structuredClone(initialCat.groups[0]);
    firstGroup.name = 'Edited Artworks Group';
    await saveGroup(firstGroup);

    const firstTheme = structuredClone(initialCat.themes[0]);
    firstTheme.name = 'Edited Series Name';
    await saveTheme(firstTheme);

    const updatedSizes = structuredClone(initialCat.sizes);
    updatedSizes[0].dimensionsInches = '18 x 24 in';
    await saveSizes(updatedSizes);

    const settings = await getSiteSettings();
    await saveSiteSettings({ ...settings, brandName: 'RCA Edited Studio' });

    const posts = await getJournalPosts(true);
    const firstPost = structuredClone(posts[0]);
    firstPost.title = 'Edited Journal Essay';
    await saveJournalPost(firstPost);

    const workshops = await getWorkshopsData(true);
    await saveWorkshopConfig({ ...workshops.config, pageTitle: 'Edited Workshops Title' });

    // Re-running default seed must NOT overwrite edited records
    await seedAllDataToFirestore({ onlyMissing: true });

    const reloadedCat = await getAllCatalogueData(true);
    assert.equal(reloadedCat.artworks.find((a) => a.id === firstArt.id)?.name, 'Updated Lotus Sanctuary');
    assert.equal(reloadedCat.groups.find((g) => g.id === firstGroup.id)?.name, 'Edited Artworks Group');
    assert.equal(reloadedCat.themes.find((t) => t.id === firstTheme.id)?.name, 'Edited Series Name');
    assert.equal(reloadedCat.sizes[0].dimensionsInches, '18 x 24 in');
    assert.equal((await getSiteSettings()).brandName, 'RCA Edited Studio');
    assert.equal((await getJournalPosts(true)).find((p) => p.id === firstPost.id)?.title, 'Edited Journal Essay');
    assert.equal((await getWorkshopsData(true)).config.pageTitle, 'Edited Workshops Title');

    // Deletion persists
    await deleteArtwork(firstArt.id);
    const afterDelete = await getAllCatalogueData(true);
    assert.equal(afterDelete.artworks.some((a) => a.id === firstArt.id), false);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('Default Rule uses hardcoded settings and resetToDefaultRule restores defaults', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    assert.equal(getUseDefaultSettingsRule(), true);
    const defaults = await getSiteSettings();
    assert.equal(defaults.brandName, SEED_SITE_SETTINGS.brandName);
    assert.equal(defaults.useDefaultSettingsRule, true);

    await saveSiteSettings(
      { ...defaults, brandName: 'Custom Brand Test', useDefaultSettingsRule: false },
      { resetToDefaultRule: false }
    );
    assert.equal(getUseDefaultSettingsRule(), false);
    const custom = await getSiteSettings();
    assert.equal(custom.brandName, 'Custom Brand Test');

    await saveSiteSettings(defaults, { resetToDefaultRule: true });
    assert.equal(getUseDefaultSettingsRule(), true);
    const restored = await getSiteSettings();
    assert.equal(restored.brandName, SEED_SITE_SETTINGS.brandName);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('userId reference avoids storing duplicate name/email and hydrates dynamically on read', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    await upsertUserOnSignIn({
      uid: 'uid_norm_1',
      email: 'meera@example.com',
      displayName: 'Meera Kapoor',
      allowlistedAdmin: false,
    });

    const enq = await createEnquiry({
      type: 'order_request',
      userId: 'uid_norm_1',
      customerName: 'Meera Kapoor',
      instagramId: '@meera',
      whatsappNumber: '+91 9876543210',
      email: 'meera@example.com',
      deliveryName: 'Meera Kapoor',
      deliveryAddress: '45 Lavelle Road, Bengaluru',
      pincode: '560001',
      city: 'Bengaluru',
      state: 'Karnataka',
      deliveryPhone: '+91 9876543210',
      items: [
        {
          artworkId: 'lotus-pond-signature',
          artworkName: 'Lotus Pond',
          themeName: 'Lotus Pond',
          variantId: 'v1',
          sizeInches: '24 x 36 in',
          quantity: 1,
        },
      ],
      customizationNotes: 'Warm gold accent',
      expectedDeliveryDate: 'N/A',
      consentGiven: true,
    });

    const wsReg = await createWorkshopRegistration({
      userId: 'uid_norm_1',
      eventId: 'ws_1',
      eventTitle: 'Resin Ocean Workshop',
      workshopType: 'offline',
      city: 'Bengaluru',
      eventDate: '2026-12-28',
      customerName: 'Meera Kapoor',
      email: 'meera@example.com',
      whatsappNumber: '+91 9876543210',
      notes: '1 seat',
    });

    const cMsg = await createContactMessage({
      userId: 'uid_norm_1',
      customerName: 'Meera Kapoor',
      email: 'meera@example.com',
      whatsappNumber: '+91 9876543210',
      subject: 'Commission Query',
      message: 'Looking for custom 36x48 wall art.',
    });

    const order = await createOrder({
      enquiryId: enq.id,
      userId: 'uid_norm_1',
      customerName: 'Meera Kapoor',
      customerEmail: 'meera@example.com',
      instagramId: '@meera',
      whatsappNumber: '+91 9876543210',
      deliveryName: 'Meera Kapoor',
      deliveryAddress: '45 Lavelle Road, Bengaluru',
      pincode: '560001',
      city: 'Bengaluru',
      state: 'Karnataka',
      deliveryPhone: '+91 9876543210',
      items: [
        {
          artworkId: 'lotus-pond-signature',
          artworkName: 'Lotus Pond',
          themeName: 'Lotus Pond',
          variantId: 'v1',
          sizeInches: '24 x 36 in',
          quantity: 1,
          unitAmountInr: 25000,
        },
      ],
      shippingInr: 1000,
      discountInr: 0,
      notes: 'Test order',
      actorEmail: 'admin@example.com',
    });

    const raw = JSON.parse(fs.readFileSync(LOCAL_STORE, 'utf8')) as {
      enquiries: Record<string, unknown>[];
      workshopRegistrations: Record<string, unknown>[];
      contactMessages: Record<string, unknown>[];
      orders: Record<string, unknown>[];
    };

    assert.equal(raw.enquiries.find((r) => r.id === enq.id)?.customerName, undefined);
    assert.equal(raw.enquiries.find((r) => r.id === enq.id)?.email, undefined);
    assert.equal(raw.workshopRegistrations.find((r) => r.id === wsReg.id)?.customerName, undefined);
    assert.equal(raw.workshopRegistrations.find((r) => r.id === wsReg.id)?.email, undefined);
    assert.equal(raw.contactMessages.find((r) => r.id === cMsg.id)?.customerName, undefined);
    assert.equal(raw.contactMessages.find((r) => r.id === cMsg.id)?.email, undefined);
    assert.equal(raw.orders.find((r) => r.id === order.id)?.customerName, undefined);
    assert.equal(raw.orders.find((r) => r.id === order.id)?.customerEmail, undefined);

    const enquiries = await listEnquiries();
    const wsRegs = await listWorkshopRegistrations();
    const contacts = await listContactMessages();
    const orders = await listOrders();
    const fetchedOrder = await getOrderByRef(order.orderRef);

    assert.equal(enquiries[0].customerName, 'Meera Kapoor');
    assert.equal(enquiries[0].email, 'meera@example.com');
    assert.equal(wsRegs[0].customerName, 'Meera Kapoor');
    assert.equal(wsRegs[0].email, 'meera@example.com');
    assert.equal(contacts[0].customerName, 'Meera Kapoor');
    assert.equal(contacts[0].email, 'meera@example.com');
    assert.equal(orders[0].customerName, 'Meera Kapoor');
    assert.equal(orders[0].customerEmail, 'meera@example.com');
    assert.equal(fetchedOrder?.customerName, 'Meera Kapoor');
    assert.equal(fetchedOrder?.customerEmail, 'meera@example.com');

    const summary = await getAdminDashboardSummary();
    assert.equal(summary.counts.enquiriesTotal, 1);
    assert.equal(summary.counts.workshopRegistrationsTotal, 1);
    assert.equal(summary.counts.contactMessagesTotal, 1);
    assert.equal(summary.orders.length, 1);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('independent About, Reels, and Journal toggles preserve Firestore data across ON/OFF switches', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    // 1. Save custom About, Reels, and Journal copy to Firestore/store
    await saveSiteSettingsSection({
      about: {
        ...SEED_SITE_SETTINGS.about,
        adminName: 'Custom Artist Name',
        adminTitle: 'Custom Studio Lead',
      },
      reelsTitle: 'Custom Studio Reels Title',
      reels: [
        {
          id: 'custom-reel-1',
          title: 'Custom Reel 1',
          caption: 'Custom caption',
          reelUrl: 'https://www.instagram.com/reel/CUSTOM123/',
          thumbnailUrl: '/images/gallery-lotus.svg',
          order: 1,
          active: true,
        },
      ],
      journalTitle: 'Custom Journal Heading',
      journalPageTitle: 'Custom Journal Page Title',
      heroVideoUrl: 'https://example.com/custom-hero.mp4',
      heroHeadline: 'Custom Hero Headline',
      visualizerTitle: 'Custom Visualizer Title',
    });

    // Initially all toggles default to ON (hardcoded), yet raw stored Firestore values are preserved
    let effective = await getSiteSettings();
    let rawStored = await getRawStoredSiteSettings();
    assert.equal(effective.about.adminName, SEED_SITE_SETTINGS.about.adminName);
    assert.equal(effective.reelsTitle, SEED_SITE_SETTINGS.reelsTitle);
    assert.equal(effective.journalTitle, SEED_SITE_SETTINGS.journalTitle);
    assert.equal(effective.heroVideoUrl, SEED_SITE_SETTINGS.heroVideoUrl);
    assert.equal(effective.heroHeadline, SEED_SITE_SETTINGS.heroHeadline);
    assert.equal(effective.visualizerTitle, SEED_SITE_SETTINGS.visualizerTitle);
    assert.equal(rawStored.about.adminName, 'Custom Artist Name');
    assert.equal(rawStored.reelsTitle, 'Custom Studio Reels Title');
    assert.equal(rawStored.journalTitle, 'Custom Journal Heading');
    assert.equal(rawStored.heroVideoUrl, 'https://example.com/custom-hero.mp4');
    assert.equal(rawStored.visualizerTitle, 'Custom Visualizer Title');

    // 2. Turn About to Firebase (OFF) while Reels & Journal Copy remain Hardcoded (ON)
    await updateSiteSettingsToggles({ useHardcodedAbout: false });
    effective = await getSiteSettings();
    assert.equal(effective.about.adminName, 'Custom Artist Name');
    assert.equal(effective.reelsTitle, SEED_SITE_SETTINGS.reelsTitle);
    assert.equal(effective.journalTitle, SEED_SITE_SETTINGS.journalTitle);

    // 3. Turn Reels to Firebase (OFF) & Journal Copy to Firebase (OFF)
    await updateSiteSettingsToggles({
      useHardcodedReels: false,
      useHardcodedJournalCopy: false,
    });
    effective = await getSiteSettings();
    assert.equal(effective.reelsTitle, 'Custom Studio Reels Title');
    assert.equal(effective.reels[0].id, 'custom-reel-1');
    assert.equal(effective.journalTitle, 'Custom Journal Heading');
    assert.equal(effective.journalPageTitle, 'Custom Journal Page Title');

    // 4. Toggle everything back ON (Hardcoded), then back OFF (Firebase): saved data MUST NOT be overwritten
    await updateSiteSettingsToggles({
      useDefaultSettingsRule: true,
      useHardcodedAbout: true,
      useHardcodedReels: true,
      useHardcodedJournalCopy: true,
      useHardcodedHero: true,
      useHardcodedVisualizer: true,
    });
    effective = await getSiteSettings();
    assert.equal(effective.about.adminName, SEED_SITE_SETTINGS.about.adminName);
    assert.equal(effective.reelsTitle, SEED_SITE_SETTINGS.reelsTitle);
    assert.equal(effective.journalTitle, SEED_SITE_SETTINGS.journalTitle);
    assert.equal(effective.heroVideoUrl, SEED_SITE_SETTINGS.heroVideoUrl);
    assert.equal(effective.visualizerTitle, SEED_SITE_SETTINGS.visualizerTitle);

    await updateSiteSettingsToggles({
      useHardcodedAbout: false,
      useHardcodedReels: false,
      useHardcodedJournalCopy: false,
      useHardcodedHero: false,
      useHardcodedVisualizer: false,
    });
    effective = await getSiteSettings();
    assert.equal(effective.about.adminName, 'Custom Artist Name');
    assert.equal(effective.reelsTitle, 'Custom Studio Reels Title');
    assert.equal(effective.reels[0].id, 'custom-reel-1');
    assert.equal(effective.journalTitle, 'Custom Journal Heading');
    assert.equal(effective.heroVideoUrl, 'https://example.com/custom-hero.mp4');
    assert.equal(effective.heroHeadline, 'Custom Hero Headline');
    assert.equal(effective.visualizerTitle, 'Custom Visualizer Title');
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});

test('partial catalogue, nav, and workshops loaders return only requested parts', async () => {
  if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);

  try {
    const nav = await getCatalogueNavData();
    assert.ok(nav.groups.length > 0);
    assert.ok(nav.themes.length > 0);

    const onlyThemes = await getCatalogueParts(['themes'], true);
    assert.ok(Array.isArray(onlyThemes.themes) && onlyThemes.themes.length > 0);
    assert.equal(onlyThemes.artworks, undefined);
    assert.equal(onlyThemes.sizes, undefined);

    const onlyCities = await getWorkshopsParts(['cities'], true);
    assert.ok(Array.isArray(onlyCities.cities) && onlyCities.cities.length > 0);
    assert.equal(onlyCities.events, undefined);
    assert.equal(onlyCities.config, undefined);
  } finally {
    if (fs.existsSync(LOCAL_STORE)) fs.unlinkSync(LOCAL_STORE);
  }
});
