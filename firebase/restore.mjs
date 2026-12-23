import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { GeoPoint, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env.local');
const BACKUP_DIR = path.join(ROOT_DIR, 'firebasebackup');
const FIRESTORE_DIR = path.join(BACKUP_DIR, 'firestore');
const STORAGE_DIR = path.join(BACKUP_DIR, 'storage');

const DRY_RUN = process.argv.includes('--dry-run');
const ALLOW_SAME_PROJECT = process.argv.includes('--allow-same-project');
const SKIP_AUTH = process.argv.includes('--skip-auth');
const SKIP_STORAGE = process.argv.includes('--skip-storage');

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let value = trimmed.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}

function deserializeValue(value, db) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((item) => deserializeValue(item, db));
  }
  if (typeof value === 'object') {
    if (value.__rcaType === 'Timestamp') {
      return new Timestamp(value.seconds, value.nanoseconds);
    }
    if (value.__rcaType === 'Date') {
      return new Date(value.iso);
    }
    if (value.__rcaType === 'GeoPoint') {
      return new GeoPoint(value.latitude, value.longitude);
    }
    if (value.__rcaType === 'DocumentReference') {
      return db.doc(value.path);
    }
    if (value.__rcaType === 'Bytes') {
      return Buffer.from(value.base64, 'base64');
    }
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = deserializeValue(v, db);
    }
    return out;
  }
  return value;
}

function collectWriteOps(collectionRef, docs, db, ops) {
  for (const doc of docs) {
    const docRef = collectionRef.doc(doc.id);
    ops.push({ ref: docRef, data: deserializeValue(doc.data || {}, db) });
    if (doc.subcollections && typeof doc.subcollections === 'object') {
      for (const [subName, subDocs] of Object.entries(doc.subcollections)) {
        if (Array.isArray(subDocs)) {
          collectWriteOps(docRef.collection(subName), subDocs, db, ops);
        }
      }
    }
  }
}

async function restoreFirestore(db) {
  if (!fs.existsSync(FIRESTORE_DIR)) {
    console.log('No firestore/ directory found in firebasebackup/. Skipping Firestore.');
    return { totalWritten: 0, collections: {} };
  }

  const files = fs.readdirSync(FIRESTORE_DIR).filter((f) => f.endsWith('.json'));
  const stats = { totalWritten: 0, collections: {} };

  for (const file of files) {
    const colName = path.basename(file, '.json');
    const docs = JSON.parse(fs.readFileSync(path.join(FIRESTORE_DIR, file), 'utf8'));
    const ops = [];
    collectWriteOps(db.collection(colName), docs, db, ops);
    stats.collections[colName] = ops.length;

    if (DRY_RUN) {
      console.log(`[DRY RUN] Would restore collection ${colName}: ${ops.length} docs (including subcollections)`);
      stats.totalWritten += ops.length;
      continue;
    }

    console.log(`Restoring collection ${colName}: ${ops.length} docs (including subcollections) ...`);
    const BATCH_SIZE = 400;
    for (let i = 0; i < ops.length; i += BATCH_SIZE) {
      const chunk = ops.slice(i, i + BATCH_SIZE);
      const batch = db.batch();
      for (const op of chunk) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
    stats.totalWritten += ops.length;
    console.log(`  -> Restored ${ops.length} docs in ${colName}`);
  }

  return stats;
}

async function restoreAuthUsers(auth) {
  const authPath = path.join(BACKUP_DIR, 'auth-users.json');
  if (!fs.existsSync(authPath)) {
    console.log('No auth-users.json found. Skipping Auth.');
    return { imported: 0, failed: 0, claimsApplied: 0 };
  }

  const users = JSON.parse(fs.readFileSync(authPath, 'utf8'));
  if (users.length === 0) {
    console.log('auth-users.json is empty. Skipping Auth.');
    return { imported: 0, failed: 0, claimsApplied: 0 };
  }

  if (DRY_RUN) {
    console.log(`[DRY RUN] Would restore ${users.length} Firebase Auth users.`);
    return { imported: users.length, failed: 0, claimsApplied: users.filter((u) => u.customClaims).length };
  }

  console.log(`Restoring ${users.length} Firebase Auth users ...`);
  const importRecords = users.map((u) => {
    const rec = {
      uid: u.uid,
      email: u.email || undefined,
      emailVerified: Boolean(u.emailVerified),
      displayName: u.displayName || undefined,
      phoneNumber: u.phoneNumber || undefined,
      photoURL: u.photoURL || undefined,
      disabled: Boolean(u.disabled),
    };
    if (u.customClaims && Object.keys(u.customClaims).length > 0) {
      rec.customClaims = u.customClaims;
    }
    if (Array.isArray(u.providerData) && u.providerData.length > 0) {
      rec.providerData = u.providerData
        .filter((p) => p.providerId && p.providerId !== 'password')
        .map((p) => ({
          uid: p.uid,
          providerId: p.providerId,
          email: p.email || undefined,
          displayName: p.displayName || undefined,
          photoURL: p.photoURL || undefined,
        }));
    }
    return rec;
  });

  let imported = 0;
  let failed = 0;
  const BATCH_SIZE = 1000;
  for (let i = 0; i < importRecords.length; i += BATCH_SIZE) {
    const chunk = importRecords.slice(i, i + BATCH_SIZE);
    const result = await auth.importUsers(chunk);
    imported += result.successCount;
    failed += result.failureCount;
    for (const err of result.errors) {
      console.warn(`  -> Auth import error at index ${err.index}: ${err.error.message}`);
    }
  }

  let claimsApplied = 0;
  for (const u of users) {
    if (u.customClaims && Object.keys(u.customClaims).length > 0) {
      try {
        await auth.setCustomUserClaims(u.uid, u.customClaims);
        claimsApplied += 1;
      } catch (err) {
        console.warn(`  -> Custom claim warning for ${u.uid}: ${err.message}`);
      }
    }
  }

  console.log(`  -> Auth restore complete: ${imported} imported, ${failed} failed, ${claimsApplied} claims applied.`);
  return { imported, failed, claimsApplied };
}

async function restoreStorage(app, bucketName) {
  const manifestPath = path.join(BACKUP_DIR, 'storage-manifest.json');
  if (!fs.existsSync(manifestPath) || !fs.existsSync(STORAGE_DIR)) {
    console.log('No Storage backup files found. Skipping Storage.');
    return { uploaded: 0 };
  }
  if (!bucketName) {
    console.log('No NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET set. Skipping Storage.');
    return { uploaded: 0 };
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (DRY_RUN) {
    console.log(`[DRY RUN] Would upload ${manifest.length} Storage files to ${bucketName}.`);
    return { uploaded: manifest.length };
  }

  const bucket = getStorage(app).bucket(bucketName);
  let uploaded = 0;
  for (const item of manifest) {
    const localPath = path.join(STORAGE_DIR, item.name);
    if (!fs.existsSync(localPath)) continue;
    await bucket.upload(localPath, {
      destination: item.name,
      metadata: {
        contentType: item.contentType || undefined,
        cacheControl: item.cacheControl || undefined,
        contentDisposition: item.contentDisposition || undefined,
        contentEncoding: item.contentEncoding || undefined,
        metadata: item.metadata || undefined,
      },
    });
    uploaded += 1;
  }
  console.log(`  -> Uploaded ${uploaded} Storage files to ${bucketName}.`);
  return { uploaded };
}

async function main() {
  loadEnvFile(ENV_PATH);

  const manifestPath = path.join(BACKUP_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error('firebasebackup/manifest.json not found. Run backup first.');
    process.exit(1);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));

  const targetProjectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!targetProjectId || !clientEmail || !privateKey) {
    console.error('Missing Firebase Admin credentials in .env.local.');
    process.exit(1);
  }

  if (manifest.sourceProjectId === targetProjectId && !ALLOW_SAME_PROJECT && !DRY_RUN) {
    console.error(
      `Safety check: Target project (${targetProjectId}) is the SAME as the backup source project (${manifest.sourceProjectId}).\n` +
        'Update .env.local to your NEW Firebase project first, or pass --allow-same-project if you really mean to overwrite it.'
    );
    process.exit(1);
  }

  console.log(
    `${DRY_RUN ? '[DRY RUN] ' : ''}Restoring backup from "${manifest.sourceProjectId}" -> "${targetProjectId}"`
  );

  const app = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert({ projectId: targetProjectId, clientEmail, privateKey }),
        storageBucket: storageBucket || undefined,
      });

  const db = getFirestore(app);
  const auth = getAuth(app);

  const firestoreStats = await restoreFirestore(db);
  const authStats = SKIP_AUTH ? { skipped: true } : await restoreAuthUsers(auth);
  const storageStats = SKIP_STORAGE ? { skipped: true } : await restoreStorage(app, storageBucket);

  console.log('\nRestore finished!');
  console.log(JSON.stringify({ firestore: firestoreStats, auth: authStats, storage: storageStats }, null, 2));
}

main().catch((err) => {
  console.error('Restore failed:', err);
  process.exit(1);
});
