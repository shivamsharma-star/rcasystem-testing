/**
 * Canonical Firestore Seed Script for Richa Chandrawanshi Arts (RCA)
 * Run with: npm run seed
 * Stores zero duplicate documents/subcollections.
 */
import 'dotenv/config';
import { getAdminDb, isFirebaseAdminConfigured } from '../src/lib/firebase/admin';
import {
  SEED_ARTWORKS,
  SEED_GROUPS,
  SEED_JOURNAL,
  SEED_SITE_SETTINGS,
  SEED_SIZES,
  SEED_THEMES,
  SEED_WORKSHOP_CONFIG,
  SEED_WORKSHOP_EVENTS,
} from '../src/data/seed';

async function seedFirestore() {
  if (!isFirebaseAdminConfigured) {
    console.error(
      'Firebase Admin credentials are not configured. Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, and FIREBASE_ADMIN_PRIVATE_KEY in .env.local.'
    );
    process.exit(1);
  }

  const db = getAdminDb();
  if (!db) throw new Error('Unable to initialize Firestore Admin client.');

  console.log('Seeding canonical RCA Firestore collections...');

  const batch = db.batch();
  for (const group of SEED_GROUPS) batch.set(db.collection('groups').doc(group.id), group, { merge: true });
  for (const theme of SEED_THEMES) batch.set(db.collection('themes').doc(theme.id), theme, { merge: true });
  for (const artwork of SEED_ARTWORKS) batch.set(db.collection('artworks').doc(artwork.id), artwork, { merge: true });
  for (const size of SEED_SIZES) batch.set(db.collection('sizes').doc(size.id), size, { merge: true });
  for (const ev of SEED_WORKSHOP_EVENTS) batch.set(db.collection('workshopEvents').doc(ev.id), ev, { merge: true });
  for (const post of SEED_JOURNAL) batch.set(db.collection('journal').doc(post.id), post, { merge: true });

  batch.set(db.collection('workshops').doc('config'), SEED_WORKSHOP_CONFIG, { merge: true });
  batch.set(db.collection('siteSettings').doc('home'), SEED_SITE_SETTINGS, { merge: true });

  await batch.commit();

  console.log(
    `Seeded ${SEED_GROUPS.length} groups, ${SEED_THEMES.length} themes, ${SEED_ARTWORKS.length} artworks, ${SEED_SIZES.length} sizes, ${SEED_WORKSHOP_EVENTS.length} workshop events, and ${SEED_JOURNAL.length} journal posts.`
  );
}

seedFirestore().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
