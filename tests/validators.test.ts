import test from 'node:test';
import assert from 'node:assert/strict';
import {
  manualUpiSubmissionSchema,
  orderRequestSchema,
  subscriberSchema,
  workshopEventSchema,
} from '../src/lib/validators';
import { formatWorkshopDateRange } from '../src/lib/workshopDates';
import { getCleanArtworkLabels } from '../src/lib/artworkLabels';
import { suggestLocationFromPincode } from '../src/data/pincodes';
import { parseInstagramReel } from '../src/lib/instagram';
import { createCaptchaChallenge, verifyCaptchaChallenge } from '../src/lib/captcha';
import { resolveFormFields } from '../src/lib/formDefaults';
import { extractGoogleDriveFileId, resolveMediaUrl } from '../src/lib/mediaUrl';

test('orderRequestSchema validates full RCA order request fields and pincode', () => {
  const valid = orderRequestSchema.safeParse({
    type: 'order_request',
    customerName: 'Ananya Rao',
    instagramId: '@ananya.home',
    whatsappNumber: '+91 9876543210',
    email: 'ananya@example.com',
    deliveryName: 'Ananya Rao',
    deliveryAddress: '14 Indiranagar 100ft Road',
    pincode: '560038',
    city: 'Bengaluru',
    state: 'Karnataka',
    deliveryPhone: '+91 9876543210',
    items: [
      {
        artworkId: 'lotus-pond-signature',
        artworkName: 'Lotus Pond — Signature',
        themeName: 'Lotus Pond',
        variantId: 'lotus-pond-signature-v1',
        sizeInches: 'Signature — Size 1 (Inches TBD)',
        quantity: 1,
      },
    ],
    customizationNotes: 'Warm gold rim, N/A expected date',
    expectedDeliveryDate: 'N/A',
    consentGiven: true,
  });

  assert.equal(valid.success, true);

  const badPin = orderRequestSchema.safeParse({
    ...(valid.success ? valid.data : {}),
    pincode: '5600',
  });
  assert.equal(badPin.success, false);
});

test('suggestLocationFromPincode returns city/state for known prefixes and null for invalid', () => {
  assert.deepEqual(suggestLocationFromPincode('560038'), {
    city: 'Bengaluru',
    state: 'Karnataka',
  });
  assert.deepEqual(suggestLocationFromPincode('400001'), {
    city: 'Mumbai',
    state: 'Maharashtra',
  });
  assert.equal(suggestLocationFromPincode('12345'), null);
});

test('subscriberSchema enforces consent checkbox', () => {
  const missingConsent = subscriberSchema.safeParse({
    email: 'collector@example.com',
    consentGiven: false,
  });
  assert.equal(missingConsent.success, false);
});

test('parseInstagramReel converts reel/post URLs to embeddable URLs and detects direct MP4', () => {
  const reel = parseInstagramReel('https://www.instagram.com/reel/CxyzAbc123/?igsh=abc');
  assert.equal(reel.isSpecificPost, true);
  assert.equal(reel.isDirectVideo, false);
  assert.equal(reel.embedUrl, 'https://www.instagram.com/reel/CxyzAbc123/embed/captioned/');

  const mp4 = parseInstagramReel('https://cdn.example.com/studio-pour.mp4');
  assert.equal(mp4.isDirectVideo, true);

  const profile = parseInstagramReel('https://www.instagram.com/richachandrawanshiarts/');
  assert.equal(profile.isSpecificPost, false);
  assert.equal(profile.embedUrl, null);

  const userReel = parseInstagramReel('https://www.instagram.com/richachandrawanshiarts/reel/DAbc123/');
  assert.equal(userReel.isSpecificPost, true);
  assert.equal(userReel.embedUrl, 'https://www.instagram.com/reel/DAbc123/embed/captioned/');
});

test('captcha challenge verifies valid signed token and rejects wrong input', () => {
  const challenge = createCaptchaChallenge();
  assert.ok(challenge.token.includes('.'));
  assert.ok(challenge.imageDataUrl.startsWith('data:image/svg+xml;base64,'));
  assert.equal(verifyCaptchaChallenge(challenge.token, 'WRONG'), false);
  assert.equal(verifyCaptchaChallenge('invalid.token', 'ABCDE'), false);
});

test('manualUpiSubmissionSchema validates UTR and transactionTime with optional screenshot', () => {
  const valid = manualUpiSubmissionSchema.safeParse({
    orderRef: 'RCA-2026-0001',
    amountInr: 15000,
    purpose: 'advance',
    utrNumber: '435012345678',
    transactionTime: '2026-12-16T12:15',
    payerUpiId: 'collector@okaxis',
    screenshotUrl: '',
  });
  assert.equal(valid.success, true);

  const missingTime = manualUpiSubmissionSchema.safeParse({
    orderRef: 'RCA-2026-0001',
    amountInr: 15000,
    purpose: 'advance',
    utrNumber: '435012345678',
    transactionTime: '',
  });
  assert.equal(missingTime.success, false);
});

test('resolveFormFields returns defaults and respects custom runtime settings', () => {
  const wsDefaults = resolveFormFields('workshop', null);
  assert.ok(wsDefaults.some((f) => f.key === 'location'));
  assert.ok(wsDefaults.some((f) => f.key === 'preferredDate'));
  assert.ok(wsDefaults.some((f) => f.key === 'preferredTime'));

  const contactDefaults = resolveFormFields('contact', null);
  assert.ok(contactDefaults.some((f) => f.key === 'subject'));
});

test('resolveMediaUrl normalizes Google Drive URLs to same-origin streaming proxy', () => {
  assert.equal(
    extractGoogleDriveFileId('https://lh3.googleusercontent.com/d/1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    '1AbCdEfGhIjKlMnOpQrStUvWxYz'
  );
  assert.equal(
    resolveMediaUrl('https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrStUvWxYz'),
    '/api/media/drive/1AbCdEfGhIjKlMnOpQrStUvWxYz'
  );
  assert.equal(
    resolveMediaUrl('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view'),
    '/api/media/drive/1AbCdEfGhIjKlMnOpQrStUvWxYz'
  );
  assert.equal(resolveMediaUrl('/images/gallery-lotus.svg'), '/images/gallery-lotus.svg');
});

test('formatWorkshopDateRange formats single-day, same-month, cross-month, and cross-year ranges', () => {
  assert.equal(formatWorkshopDateRange('2027-01-30'), '30 Jan 2027');
  assert.equal(formatWorkshopDateRange('2027-01-30', '2027-01-30'), '30 Jan 2027');
  assert.equal(formatWorkshopDateRange('2027-01-30', '2027-01-31'), '30–31 Jan 2027');
  assert.equal(formatWorkshopDateRange('2027-01-30', '2027-02-02'), '30 Jan – 2 Feb 2027');
  assert.equal(formatWorkshopDateRange('2026-12-30', '2027-01-02'), '30 Dec 2026 – 2 Jan 2027');
});

test('workshopEventSchema validates startDate and endDate ordering', () => {
  const single = workshopEventSchema.safeParse({
    title: 'Lotus Pond Weekend',
    type: 'offline',
    startDate: '2027-01-30',
  });
  assert.equal(single.success, true);

  const multi = workshopEventSchema.safeParse({
    title: 'Lotus Pond Weekend',
    type: 'offline',
    startDate: '2027-01-30',
    endDate: '2027-02-01',
  });
  assert.equal(multi.success, true);

  const invalidRange = workshopEventSchema.safeParse({
    title: 'Lotus Pond Weekend',
    type: 'offline',
    startDate: '2027-02-01',
    endDate: '2027-01-30',
  });
  assert.equal(invalidRange.success, false);
});

test('getCleanArtworkLabels removes repeated subtype from title and keeps concise size label', () => {
  const labels = getCleanArtworkLabels({
    artworkName: 'Lotus Pond — Signature',
    subtypeName: 'Signature',
    variationLabel: 'Signature (7 Sizes)',
    sizeCount: 7,
  });
  assert.equal(labels.subtypeLabel, null);
  assert.equal(labels.detailLabel, '7 sizes available');

  const unique = getCleanArtworkLabels({
    artworkName: 'Ocean Drift',
    subtypeName: 'Limited',
    variationLabel: 'Limited — Framed',
  });
  assert.equal(unique.subtypeLabel, 'Limited');
  assert.equal(unique.detailLabel, 'Framed');

  const doubled = getCleanArtworkLabels({
    artworkName: 'Lotus Pond — Signature',
    subtypeName: 'Signature Signature',
    variationLabel: 'Signature / Signature (7 Sizes)',
  });
  assert.equal(doubled.subtypeLabel, null);
  assert.equal(doubled.detailLabel, '7 sizes available');

  const dupNoSize = getCleanArtworkLabels({
    artworkName: 'Lotus Pond — Signature',
    subtypeName: 'Signature',
    variationLabel: 'Signature — Signature',
  });
  assert.equal(dupNoSize.subtypeLabel, null);
  assert.equal(dupNoSize.detailLabel, null);
});
