'use client';

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getFirebaseDb } from './client';
import type {
  ContactMessageRecord,
  ContactMessageStatus,
  EnquiryRecord,
  OrderRecord,
  PaymentRecord,
  StaffRole,
  UserProfileRecord,
  WorkshopRegistrationRecord,
} from '@/types/rca';

const ALLOWLIST_EMAILS = ['richa.chandrawanshi.arts@gmail.com'];

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

/**
 * Directly syncs the signed-in Firebase User into Cloud Firestore `users/{uid}`.
 * Works immediately with ONLY client NEXT_PUBLIC_FIREBASE_* keys.
 */
export async function syncSignedInUserToFirestore(
  firebaseUser: User
): Promise<{ profile: UserProfileRecord; isNewUser: boolean } | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const userRef = doc(db, 'users', firebaseUser.uid);
  const now = new Date().toISOString();
  const email = (firebaseUser.email || '').trim().toLowerCase();
  const googleName =
    firebaseUser.displayName ||
    firebaseUser.providerData?.find((p) => p?.displayName)?.displayName ||
    '';
  const displayName = googleName || email.split('@')[0] || 'Collector';

  const snap = await getDoc(userRef);
  if (!snap.exists()) {
    const profile: UserProfileRecord = {
      uid: firebaseUser.uid,
      email,
      displayName,
      photoURL: firebaseUser.photoURL || null,
      isAdmin: false, // Always false on client creation; promoted via Firestore Console or Owner Admin
      role: 'customer',
      favorites: [],
      fcmTokens: [],
      welcomeEmailSent: false,
      createdAt: now,
      lastLoginAt: now,
    };
    await setDoc(userRef, profile);
    return { profile, isNewUser: true };
  }

  const existing = snap.data() as UserProfileRecord;
  const emailPrefix = email.split('@')[0];
  const resolvedName =
    googleName && (!existing.displayName || existing.displayName === emailPrefix)
      ? googleName
      : existing.displayName || displayName;

  const patch = {
    email: email || existing.email,
    displayName: resolvedName,
    photoURL: firebaseUser.photoURL || existing.photoURL || null,
    lastLoginAt: now,
  };
  await updateDoc(userRef, patch);

  const isAllowlisted = Boolean(email && ALLOWLIST_EMAILS.includes(email));
  const isAdmin = existing.isAdmin === true || isAllowlisted;
  const role: StaffRole = isAdmin ? 'owner' : 'customer';

  return {
    profile: {
      ...existing,
      ...patch,
      isAdmin,
      role,
    },
    isNewUser: false,
  };
}

export async function updateClientUserProfileInFirestore(
  uid: string,
  patch: Partial<
    Pick<
      UserProfileRecord,
      | 'displayName'
      | 'whatsappNumber'
      | 'instagramId'
      | 'defaultAddress'
      | 'favorites'
      | 'fcmTokens'
      | 'welcomeEmailSent'
      | 'welcomeEmailStatus'
    >
  >
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const userRef = doc(db, 'users', uid);
  const cleanPatch = stripUndefinedDeep(patch);
  try {
    await updateDoc(userRef, cleanPatch);
  } catch (err: unknown) {
    const code = (err as { code?: string })?.code;
    if (code === 'not-found') {
      const now = new Date().toISOString();
      await setDoc(userRef, {
        uid,
        email: '',
        displayName: 'Collector',
        isAdmin: false,
        role: 'customer',
        favorites: [],
        fcmTokens: [],
        welcomeEmailSent: false,
        createdAt: now,
        lastLoginAt: now,
        ...cleanPatch,
      });
      return;
    }
    throw err;
  }
}

export async function saveEnquiryDirectToFirestore(enquiry: EnquiryRecord): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const clean = stripUndefinedDeep(enquiry) as unknown as Record<string, unknown>;
  if (clean.userId) {
    delete clean.customerName;
    delete clean.email;
  }
  await setDoc(doc(db, 'enquiries', enquiry.id), clean);
}

export async function saveWorkshopRegistrationDirectToFirestore(
  reg: WorkshopRegistrationRecord
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const clean = stripUndefinedDeep(reg) as unknown as Record<string, unknown>;
  if (clean.userId) {
    delete clean.customerName;
    delete clean.email;
  }
  await setDoc(doc(db, 'workshopRegistrations', reg.id), clean);
}

export async function saveContactMessageDirectToFirestore(
  msg: ContactMessageRecord
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  const clean = stripUndefinedDeep(msg) as unknown as Record<string, unknown>;
  if (clean.userId) {
    delete clean.customerName;
    delete clean.email;
  }
  await setDoc(doc(db, 'contactMessages', msg.id), clean);
}

export async function fetchUserDashboardFromFirestore(
  uid: string
): Promise<{
  profile: UserProfileRecord | null;
  enquiries: EnquiryRecord[];
  workshopRegistrations: WorkshopRegistrationRecord[];
  orders: (OrderRecord & { payments?: PaymentRecord[] })[];
} | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const userSnap = await getDoc(doc(db, 'users', uid));
  const profile = userSnap.exists() ? (userSnap.data() as UserProfileRecord) : null;

  const [enqSnap, wsSnap, ordSnap] = await Promise.all([
    getDocs(
      query(collection(db, 'enquiries'), where('userId', '==', uid), orderBy('createdAt', 'desc'))
    ).catch(async () => {
      return await getDocs(query(collection(db, 'enquiries'), where('userId', '==', uid)));
    }),
    getDocs(
      query(collection(db, 'workshopRegistrations'), where('userId', '==', uid))
    ).catch(() => null),
    getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid))
    ).catch(() => null),
  ]);

  const enquiries = enqSnap.docs
    .map((d) => d.data() as EnquiryRecord)
    .filter((e) => e.type === 'order_request' || e.type === 'consultation')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const workshopRegistrations = wsSnap
    ? wsSnap.docs
        .map((d) => d.data() as WorkshopRegistrationRecord)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const ordersRaw = ordSnap
    ? ordSnap.docs
        .map((d) => d.data() as OrderRecord)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    : [];

  const orders = await Promise.all(
    ordersRaw.map(async (ord) => ({
      ...ord,
      payments: await listOrderPaymentsFromFirestore(ord.id),
    }))
  );

  return { profile, enquiries, workshopRegistrations, orders };
}

export async function saveDocDirectToFirestore(
  collectionName: string,
  docId: string,
  data: Record<string, unknown>,
  merge = false
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, collectionName, docId), stripUndefinedDeep(data), { merge });
}

export async function deleteDocDirectToFirestore(
  collectionName: string,
  docId: string
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await deleteDoc(doc(db, collectionName, docId));
}

export async function listCollectionDirectFromFirestore<T>(
  collectionName: string
): Promise<T[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, collectionName));
    if (snap.empty) return [];
    return snap.docs.map((d) => d.data() as T);
  } catch {
    return null;
  }
}

export async function fetchDocDirectFromFirestore<T>(
  collectionName: string,
  docId: string
): Promise<T | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, collectionName, docId));
    return snap.exists() ? (snap.data() as T) : null;
  } catch {
    return null;
  }
}

export async function updateUserAdminDirectToFirestore(
  uid: string,
  isAdmin: boolean,
  role?: StaffRole
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await updateDoc(doc(db, 'users', uid), {
    isAdmin,
    role: role ?? (isAdmin ? 'owner' : 'customer'),
  });
}

export async function listAllUsersFromFirestore(): Promise<UserProfileRecord[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'users'));
    return snap.docs
      .map((d) => d.data() as UserProfileRecord)
      .sort((a, b) => (b.lastLoginAt || '').localeCompare(a.lastLoginAt || ''));
  } catch {
    return null;
  }
}

export async function listAllEnquiriesFromFirestore(): Promise<EnquiryRecord[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'enquiries'));
    return snap.docs
      .map((d) => d.data() as EnquiryRecord)
      .filter((e) => e.type === 'order_request' || e.type === 'consultation')
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function listAllWorkshopRegistrationsFromFirestore(): Promise<
  WorkshopRegistrationRecord[] | null
> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'workshopRegistrations'));
    return snap.docs
      .map((d) => d.data() as WorkshopRegistrationRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function updateWorkshopRegistrationDirectToFirestore(
  id: string,
  patch: Partial<Pick<WorkshopRegistrationRecord, 'status' | 'linkedOrderRef'>>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, 'workshopRegistrations', id), patch, { merge: true });
}

export async function fetchOrderByRefFromFirestore(
  orderRef: string
): Promise<{ order: OrderRecord; payments: PaymentRecord[] } | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const clean = orderRef.trim().toUpperCase();
    const snap = await getDocs(query(collection(db, 'orders'), where('orderRef', '==', clean)));
    if (snap.empty) return null;
    const order = snap.docs[0].data() as OrderRecord;
    const paySnap = await getDocs(collection(db, 'orders', order.id, 'payments')).catch(() => null);
    const payments = paySnap
      ? paySnap.docs
          .map((d) => d.data() as PaymentRecord)
          .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      : [];
    return { order, payments };
  } catch {
    return null;
  }
}

export async function savePaymentDirectToFirestore(
  orderId: string,
  payment: PaymentRecord
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, 'orders', orderId, 'payments', payment.id), payment, { merge: true });
}

export async function updateOrderDirectToFirestore(
  orderId: string,
  patch: Partial<OrderRecord>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, 'orders', orderId), patch, { merge: true });
}

export async function listOrderPaymentsFromFirestore(
  orderId: string
): Promise<PaymentRecord[]> {
  const db = getFirebaseDb();
  if (!db) return [];
  try {
    const snap = await getDocs(collection(db, 'orders', orderId, 'payments'));
    return snap.docs
      .map((d) => d.data() as PaymentRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export async function listAllContactMessagesFromFirestore(): Promise<
  ContactMessageRecord[] | null
> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'contactMessages'));
    return snap.docs
      .map((d) => d.data() as ContactMessageRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function updateContactMessageDirectToFirestore(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, 'contactMessages', id), { status }, { merge: true });
}

export async function listAllOrdersFromFirestore(): Promise<OrderRecord[] | null> {
  const db = getFirebaseDb();
  if (!db) return null;
  try {
    const snap = await getDocs(collection(db, 'orders'));
    return snap.docs
      .map((d) => d.data() as OrderRecord)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return null;
  }
}

export async function updateEnquiryDirectToFirestore(
  id: string,
  patch: Partial<Pick<EnquiryRecord, 'status' | 'linkedOrderRef'>>
): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await setDoc(doc(db, 'enquiries', id), patch, { merge: true });
}

export async function deleteOrderDirectToFirestore(orderId: string): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  try {
    const paymentsSnap = await getDocs(collection(db, 'orders', orderId, 'payments'));
    await Promise.all(
      paymentsSnap.docs.map((p) => deleteDoc(doc(db, 'orders', orderId, 'payments', p.id)))
    );
  } catch {
    // Proceed to delete parent order doc even if payments subcollection is empty/inaccessible
  }
  await deleteDoc(doc(db, 'orders', orderId));
}
