import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import {
  DocumentReference,
  GeoPoint,
  getFirestore,
  Timestamp,
} from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT_DIR, '.env.local');
const BACKUP_DIR = path.join(ROOT_DIR, 'firebasebackup');
const FIRESTORE_DIR = path.join(BACKUP_DIR, 'firestore');
const STORAGE_DIR = path.join(BACKUP_DIR, 'storage');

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

function serializeValue(value) {
  if (value === null || value === undefined) return value;
  if (value instanceof Timestamp) {
    return {
      __rcaType: 'Timestamp',
      seconds: value.seconds,
      nanoseconds: value.nanoseconds,
      iso: value.toDate().toISOString(),
    };
  }
  if (value instanceof Date) {
    return {
      __rcaType: 'Date',
      iso: value.toISOString(),
    };
  }
  if (value instanceof GeoPoint) {
    return {
      __rcaType: 'GeoPoint',
      latitude: value.latitude,
      longitude: value.longitude,
    };
  }
  if (value instanceof DocumentReference) {
    return {
      __rcaType: 'DocumentReference',
      path: value.path,
    };
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    return {
      __rcaType: 'Bytes',
      base64: Buffer.from(value).toString('base64'),
    };
  }
  if (Array.isArray(value)) {
    return value.map(serializeValue);
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = serializeValue(v);
      }
    }
    return out;
  }
  return value;
}

async function exportCollectionRecursive(collectionRef, stats, collectionPath) {
  const snapshot = await collectionRef.get();
  const docs = [];
  let docCount = 0;

  for (const doc of snapshot.docs) {
    docCount += 1;
    const subcollections = {};
    const subRefs = await doc.ref.listCollections();
    for (const subRef of subRefs) {
      const subPath = `${collectionPath}/${doc.id}/${subRef.id}`;
      const subDocs = await exportCollectionRecursive(subRef, stats, subPath);
      subcollections[subRef.id] = subDocs;
      stats.subcollectionCounts[subRef.id] =
        (stats.subcollectionCounts[subRef.id] || 0) + subDocs.length;
    }

    const entry = {
      id: doc.id,
      data: serializeValue(doc.data()),
    };
    if (Object.keys(subcollections).length > 0) {
      entry.subcollections = subcollections;
    }
    docs.push(entry);
  }

  return docs;
}

async function exportFirestore(db) {
  fs.mkdirSync(FIRESTORE_DIR, { recursive: true });
  const rootCollections = await db.listCollections();
  const stats = {
    collectionCounts: {},
    subcollectionCounts: {},
    totalDocuments: 0,
    totalSubdocuments: 0,
  };

  for (const colRef of rootCollections) {
    console.log(`Exporting Firestore collection: ${colRef.id} ...`);
    const docs = await exportCollectionRecursive(colRef, stats, colRef.id);
    stats.collectionCounts[colRef.id] = docs.length;
    stats.totalDocuments += docs.length;

    const outPath = path.join(FIRESTORE_DIR, `${colRef.id}.json`);
    fs.writeFileSync(outPath, JSON.stringify(docs, null, 2), 'utf8');
    console.log(`  -> ${docs.length} root docs saved to firestore/${colRef.id}.json`);
  }

  stats.totalSubdocuments = Object.values(stats.subcollectionCounts).reduce((a, b) => a + b, 0);
  return stats;
}

async function exportAuthUsers(auth) {
  console.log('Exporting Firebase Auth users ...');
  const users = [];
  const providerCounts = {};
  let pageToken = undefined;

  do {
    const result = await auth.listUsers(1000, pageToken);
    for (const user of result.users) {
      const providers = user.providerData.map((p) => p.providerId);
      for (const p of providers) {
        providerCounts[p] = (providerCounts[p] || 0) + 1;
      }
      users.push({
        uid: user.uid,
        email: user.email || null,
        emailVerified: user.emailVerified,
        displayName: user.displayName || null,
        phoneNumber: user.phoneNumber || null,
        photoURL: user.photoURL || null,
        disabled: user.disabled,
        customClaims: user.customClaims || null,
        providerData: user.providerData.map((p) => ({
          uid: p.uid,
          displayName: p.displayName || null,
          email: p.email || null,
          photoURL: p.photoURL || null,
          phoneNumber: p.phoneNumber || null,
          providerId: p.providerId,
        })),
        metadata: {
          creationTime: user.metadata.creationTime || null,
          lastSignInTime: user.metadata.lastSignInTime || null,
          lastRefreshTime: user.metadata.lastRefreshTime || null,
        },
        tenantId: user.tenantId || null,
      });
    }
    pageToken = result.pageToken;
  } while (pageToken);

  fs.writeFileSync(
    path.join(BACKUP_DIR, 'auth-users.json'),
    JSON.stringify(users, null, 2),
    'utf8'
  );
  console.log(`  -> ${users.length} auth users saved to auth-users.json`);
  return { count: users.length, providerCounts };
}

async function exportStorage(app, bucketName) {
  if (!bucketName) {
    return { status: 'skipped_no_bucket_configured', fileCount: 0, totalBytes: 0 };
  }
  console.log(`Checking Firebase Storage bucket: ${bucketName} ...`);
  try {
    const bucket = getStorage(app).bucket(bucketName);
    const [exists] = await bucket.exists();
    if (!exists) {
      console.log('  -> Storage bucket does not exist (skipping).');
      return { status: 'bucket_not_found', bucket: bucketName, fileCount: 0, totalBytes: 0 };
    }
    const [files] = await bucket.getFiles();
    if (files.length === 0) {
      console.log('  -> Storage bucket is empty.');
      return { status: 'empty', bucket: bucketName, fileCount: 0, totalBytes: 0 };
    }

    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    const manifest = [];
    let totalBytes = 0;

    for (const file of files) {
      if (file.name.endsWith('/')) continue;
      const localPath = path.join(STORAGE_DIR, file.name);
      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      await file.download({ destination: localPath });
      const [meta] = await file.getMetadata();
      const size = Number(meta.size || 0);
      totalBytes += size;
      manifest.push({
        name: file.name,
        contentType: meta.contentType || null,
        size,
        metadata: meta.metadata || null,
        cacheControl: meta.cacheControl || null,
        contentDisposition: meta.contentDisposition || null,
        contentEncoding: meta.contentEncoding || null,
      });
    }

    fs.writeFileSync(
      path.join(BACKUP_DIR, 'storage-manifest.json'),
      JSON.stringify(manifest, null, 2),
      'utf8'
    );
    console.log(`  -> ${manifest.length} storage files downloaded (${totalBytes} bytes).`);
    return { status: 'exported', bucket: bucketName, fileCount: manifest.length, totalBytes };
  } catch (err) {
    console.warn(`  -> Storage export warning: ${err.message}`);
    return {
      status: 'error',
      bucket: bucketName,
      error: err.message,
      fileCount: 0,
      totalBytes: 0,
    };
  }
}

function copyRulesAndIndexes() {
  const rulesDir = path.join(BACKUP_DIR, 'config');
  fs.mkdirSync(rulesDir, { recursive: true });
  const files = ['firestore.rules', 'firestore.indexes.json', 'storage.rules'];
  const copied = [];
  for (const name of files) {
    const src = path.join(ROOT_DIR, 'firebase', name);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(rulesDir, name));
      copied.push(name);
    }
  }
  return copied;
}

async function main() {
  loadEnvFile(ENV_PATH);

  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

  if (!projectId || !clientEmail || !privateKey) {
    console.error(
      'Missing Firebase Admin credentials in .env.local (FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, FIREBASE_ADMIN_PRIVATE_KEY).'
    );
    process.exit(1);
  }

  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  console.log(`Starting full Firebase backup for project: ${projectId}`);
  const app = getApps().length
    ? getApps()[0]
    : initializeApp({
        credential: cert({ projectId, clientEmail, privateKey }),
        storageBucket: storageBucket || undefined,
      });

  const db = getFirestore(app);
  const auth = getAuth(app);

  const firestoreStats = await exportFirestore(db);
  const authStats = await exportAuthUsers(auth);
  const storageStats = await exportStorage(app, storageBucket);
  const copiedConfig = copyRulesAndIndexes();

  const manifest = {
    sourceProjectId: projectId,
    sourceStorageBucket: storageBucket || null,
    exportedAt: new Date().toISOString(),
    firestore: firestoreStats,
    auth: authStats,
    storage: storageStats,
    copiedConfigFiles: copiedConfig,
  };

  fs.writeFileSync(
    path.join(BACKUP_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2),
    'utf8'
  );

  console.log('\nBackup completed successfully!');
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error('Backup failed:', err);
  process.exit(1);
});
