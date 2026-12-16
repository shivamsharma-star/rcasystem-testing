import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createContactMessage,
  createEnquiry,
  createWorkshopRegistration,
  deleteArtwork,
  getAllCatalogueData,
  getJournalPosts,
  getSiteSettings,
  getUserProfile,
  getWorkshopsData,
  listContactMessages,
  listEnquiries,
  listEnquiriesForUser,
  listWorkshopRegistrations,
  saveArtwork,
  saveGroup,
  saveJournalPost,
  saveSiteSettings,
  saveSizes,
  saveTheme,
  saveWorkshopConfig,
  seedAllDataToFirestore,
  updateContactMessageStatus,
  updateUserAdminAccess,
  updateUserSelfProfile,
  updateWorkshopRegistrationStatus,
  upsertUserOnSignIn,
} from '../src/lib/firebase/repository';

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
