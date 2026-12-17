import fs from 'fs';
import path from 'path';
import type {
  AdminDashboardCounts,
  ArtworkRecord,
  AuditEntry,
  CityRecord,
  ContactMessageRecord,
  ContactMessageStatus,
  CustomCategoryRecord,
  EnquiryRecord,
  GoogleDriveRuntimeConfig,
  GroupRecord,
  JournalPostRecord,
  MasterSize,
  MediaAssetRecord,
  OrderLineItem,
  OrderRecord,
  OrderStatus,
  PaymentRecord,
  SiteSettingsHome,
  StaffRole,
  SubscriberRecord,
  SubtypeRecord,
  ThemeRecord,
  UserProfileRecord,
  WorkshopConfig,
  WorkshopEventRecord,
  WorkshopRegistrationRecord,
  WorkshopRegistrationStatus,
} from '@/types/rca';
import {
  SEED_ARTWORKS,
  SEED_CITIES,
  SEED_CUSTOM_CATEGORIES,
  SEED_GROUPS,
  SEED_JOURNAL,
  SEED_SITE_SETTINGS,
  SEED_SIZES,
  SEED_SUBTYPES,
  SEED_THEMES,
  SEED_WORKSHOP_CONFIG,
  SEED_WORKSHOP_EVENTS,
} from '@/data/seed';
import { getAdminDb } from './admin';
import { calculateOrderTotals, recomputeOrderPaymentState } from '@/lib/payments/calculations';

interface LocalStoreShape {
  groups: GroupRecord[];
  themes: ThemeRecord[];
  artworks: ArtworkRecord[];
  sizes: MasterSize[];
  customCategories: CustomCategoryRecord[];
  subtypes: SubtypeRecord[];
  cities: CityRecord[];
  workshopConfig: WorkshopConfig;
  workshopEvents: WorkshopEventRecord[];
  workshopRegistrations: WorkshopRegistrationRecord[];
  contactMessages: ContactMessageRecord[];
  journal: JournalPostRecord[];
  siteSettings: SiteSettingsHome;
  useDefaultSettingsRule?: boolean;
  subscribers: SubscriberRecord[];
  enquiries: EnquiryRecord[];
  orders: OrderRecord[];
  payments: PaymentRecord[];
  audit: AuditEntry[];
  users: UserProfileRecord[];
  mediaAssets: MediaAssetRecord[];
  googleDriveConfig?: GoogleDriveRuntimeConfig | null;
}

const LOCAL_STORE_PATH = path.join(process.cwd(), '.rca-local-store.json');

function createInitialStore(): LocalStoreShape {
  return {
    groups: structuredClone(SEED_GROUPS),
    themes: structuredClone(SEED_THEMES),
    artworks: structuredClone(SEED_ARTWORKS),
    sizes: structuredClone(SEED_SIZES),
    customCategories: structuredClone(SEED_CUSTOM_CATEGORIES),
    subtypes: structuredClone(SEED_SUBTYPES),
    cities: structuredClone(SEED_CITIES),
    workshopConfig: structuredClone(SEED_WORKSHOP_CONFIG),
    workshopEvents: structuredClone(SEED_WORKSHOP_EVENTS),
    workshopRegistrations: [],
    contactMessages: [],
    journal: structuredClone(SEED_JOURNAL),
    siteSettings: structuredClone(SEED_SITE_SETTINGS),
    useDefaultSettingsRule: true,
    subscribers: [],
    enquiries: [],
    orders: [],
    payments: [],
    audit: [],
    users: [],
    mediaAssets: [],
    googleDriveConfig: null,
  };
}

function readLocalStore(): LocalStoreShape {
  try {
    if (fs.existsSync(LOCAL_STORE_PATH)) {
      const raw = fs.readFileSync(LOCAL_STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<LocalStoreShape>;
      const base = createInitialStore();
      return { ...base, ...parsed };
    }
  } catch {
    // Fall back to fresh seed store if file is unreadable
  }
  const initial = createInitialStore();
  writeLocalStore(initial);
  return initial;
}

function writeLocalStore(store: LocalStoreShape): void {
  try {
    fs.writeFileSync(LOCAL_STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem edge cases
  }
}

export function getTodayIstDateString(): string {
  const now = new Date();
  const istMs = now.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

/**
 * Automatically transitions past workshop events (date < today IST) to 'archived'.
 */
function applyWorkshopAutoArchive(events: WorkshopEventRecord[]): WorkshopEventRecord[] {
  const todayIst = getTodayIstDateString();
  return events.map((ev) => {
    if (ev.status === 'live' && ev.date < todayIst) {
      return { ...ev, status: 'archived' as const };
    }
    return ev;
  });
}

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

// ============================================================================
// SERVER-SIDE TTL CACHE & DEFAULT SETTINGS RULE (ZERO-DB-READ SETTINGS MODE)
// ============================================================================

const PUBLIC_CACHE_TTL_MS = 60_000;
const SETTINGS_CACHE_TTL_MS = 5 * 60_000;
const USER_CACHE_TTL_MS = 5 * 60_000;

interface RcaRepoCache {
  cataloguePublic?: { data: Awaited<ReturnType<typeof _fetchCatalogueData>>; expiresAt: number };
  catalogueAll?: { data: Awaited<ReturnType<typeof _fetchCatalogueData>>; expiresAt: number };
  workshopsPublic?: { data: Awaited<ReturnType<typeof _fetchWorkshopsData>>; expiresAt: number };
  workshopsAll?: { data: Awaited<ReturnType<typeof _fetchWorkshopsData>>; expiresAt: number };
  journalPublic?: { data: JournalPostRecord[]; expiresAt: number };
  journalAll?: { data: JournalPostRecord[]; expiresAt: number };
  siteSettings?: { data: SiteSettingsHome; expiresAt: number };
  adminUsers?: { data: UserProfileRecord[]; expiresAt: number };
  userProfiles: Map<string, { data: UserProfileRecord; expiresAt: number }>;
  useDefaultSettingsRule?: boolean;
}

const globalForCache = globalThis as typeof globalThis & { __rcaRepoCache?: RcaRepoCache };
if (!globalForCache.__rcaRepoCache) {
  globalForCache.__rcaRepoCache = {
    userProfiles: new Map(),
  };
}

function getRepoCache(): RcaRepoCache {
  return globalForCache.__rcaRepoCache!;
}

function isCacheEnabled(): boolean {
  return process.env.NODE_ENV !== 'test';
}

export function invalidateCatalogueCache(): void {
  const c = getRepoCache();
  c.cataloguePublic = undefined;
  c.catalogueAll = undefined;
}

export function invalidateWorkshopsCache(): void {
  const c = getRepoCache();
  c.workshopsPublic = undefined;
  c.workshopsAll = undefined;
}

export function invalidateJournalCache(): void {
  const c = getRepoCache();
  c.journalPublic = undefined;
  c.journalAll = undefined;
}

export function invalidateSiteSettingsCache(): void {
  getRepoCache().siteSettings = undefined;
}

export function invalidateUserProfileCache(uid?: string): void {
  const c = getRepoCache();
  c.adminUsers = undefined;
  if (uid) {
    c.userProfiles.delete(uid);
  } else {
    c.userProfiles.clear();
  }
}

export function getUseDefaultSettingsRule(): boolean {
  if (process.env.RCA_CUSTOM_SITE_SETTINGS === 'true') {
    const c = getRepoCache();
    if (c.useDefaultSettingsRule !== undefined) return c.useDefaultSettingsRule;
    return false;
  }
  const db = getAdminDb();
  if (!db) {
    if (!fs.existsSync(LOCAL_STORE_PATH)) {
      getRepoCache().useDefaultSettingsRule = undefined;
      return true;
    }
    const localFlag = readLocalStore().useDefaultSettingsRule;
    if (typeof localFlag === 'boolean') return localFlag;
  }
  const c = getRepoCache();
  if (c.useDefaultSettingsRule !== undefined) {
    return c.useDefaultSettingsRule;
  }
  return true;
}

export function setUseDefaultSettingsRule(enabled: boolean): void {
  const c = getRepoCache();
  c.useDefaultSettingsRule = enabled;
  c.siteSettings = undefined;
  if (!getAdminDb()) {
    const store = readLocalStore();
    store.useDefaultSettingsRule = enabled;
    writeLocalStore(store);
  }
}

let firestoreSeedPromise: Promise<void> | null = null;

async function ensureFirestoreSeeded(): Promise<void> {
  const db = getAdminDb();
  if (!db) return;
  if (firestoreSeedPromise) return firestoreSeedPromise;

  firestoreSeedPromise = (async () => {
    try {
      // Single lightweight read per server instance; never reads/seeds siteSettings/home automatically.
      const seedMetaRef = db.collection('integrations').doc('seedState');
      const seedMetaSnap = await seedMetaRef.get();

      const meta = (seedMetaSnap.exists ? seedMetaSnap.data() : {}) as {
        seededAt?: string;
        subtypesSeededAt?: string;
      };

      if (meta.seededAt && meta.subtypesSeededAt) {
        return;
      }

      const [groupsSnap, subtypesSnap] = await Promise.all([
        !meta.seededAt ? db.collection('groups').limit(1).get() : Promise.resolve(null),
        !meta.subtypesSeededAt ? db.collection('subtypes').limit(1).get() : Promise.resolve(null),
      ]);

      if (!meta.seededAt && groupsSnap?.empty) {
        await seedAllDataToFirestore({ onlyMissing: true });
      } else if (!meta.subtypesSeededAt && subtypesSnap?.empty) {
        const batch = db.batch();
        for (const sub of SEED_SUBTYPES) {
          batch.set(db.collection('subtypes').doc(sub.id), stripUndefinedDeep(sub));
        }
        batch.set(
          seedMetaRef,
          { subtypesSeededAt: new Date().toISOString() },
          { merge: true }
        );
        await batch.commit();
      } else {
        await seedMetaRef.set(
          {
            seededAt: meta.seededAt || new Date().toISOString(),
            subtypesSeededAt: meta.subtypesSeededAt || new Date().toISOString(),
          },
          { merge: true }
        );
      }
    } catch {
      // Allow retry on next request if a transient Firestore error occurred
      firestoreSeedPromise = null;
    }
  })();

  return firestoreSeedPromise;
}

// ============================================================================
// PUBLIC READS (filter out draft/hidden/archived unless explicitly requested)
// ============================================================================

async function fetchPublicCollectionFromRest<T extends { id: string }>(
  collectionName: string
): Promise<T[] | null> {
  if (process.env.NODE_ENV === 'test') return null;
  const pid = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!pid) return null;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/${collectionName}?pageSize=300`,
      { signal: AbortSignal.timeout(2500), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const rawText = await res.text();
    if (!rawText || !rawText.trim()) return null;
    const json = JSON.parse(rawText) as {
      documents?: Array<{ fields?: Record<string, Record<string, unknown>> }>;
    };
    if (!Array.isArray(json.documents) || json.documents.length === 0) return null;
    const items: T[] = [];
    for (const d of json.documents) {
      if (!d.fields) continue;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(d.fields)) {
        out[k] = parseFirestoreRestValue(v);
      }
      if (out.id) items.push(out as T);
    }
    return items.length > 0 ? items : null;
  } catch {
    return null;
  }
}

function mergeById<T extends { id: string }>(base: T[], incoming: T[] | null): T[] {
  if (!incoming || incoming.length === 0) return base;
  const map = new Map<string, T>();
  for (const item of base) map.set(item.id, item);
  for (const item of incoming) map.set(item.id, item);
  return Array.from(map.values());
}

export async function getAllCatalogueData(includeNonPublic = false) {
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = includeNonPublic ? cache.catalogueAll : cache.cataloguePublic;
    if (entry && entry.expiresAt > Date.now()) {
      return entry.data;
    }
  }
  const data = await _fetchCatalogueData(includeNonPublic);
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = { data, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS };
    if (includeNonPublic) cache.catalogueAll = entry;
    else cache.cataloguePublic = entry;
  }
  return data;
}

async function _fetchCatalogueData(includeNonPublic = false) {
  const db = getAdminDb();
  if (!db) {
    const localHasFile = fs.existsSync(LOCAL_STORE_PATH);
    const store = readLocalStore();
    const [restGroups, restThemes, restArtworks, restCustomCats, restSubtypes] = localHasFile
      ? [null, null, null, null, null]
      : await Promise.all([
          fetchPublicCollectionFromRest<GroupRecord>('groups'),
          fetchPublicCollectionFromRest<ThemeRecord>('themes'),
          fetchPublicCollectionFromRest<ArtworkRecord>('artworks'),
          fetchPublicCollectionFromRest<CustomCategoryRecord>('customCategories'),
          fetchPublicCollectionFromRest<SubtypeRecord>('subtypes'),
        ]);

    const mergedGroups = mergeById(store.groups, restGroups);
    const mergedThemes = mergeById(store.themes, restThemes);
    const mergedArtworks = mergeById(store.artworks, restArtworks);
    const mergedCustomCategories = mergeById(store.customCategories, restCustomCats);
    const mergedSubtypes = mergeById(store.subtypes || SEED_SUBTYPES, restSubtypes);

    const groups = includeNonPublic
      ? mergedGroups
      : mergedGroups.filter((g) => g.status === 'live' || g.status === 'coming_soon');
    const themes = includeNonPublic
      ? mergedThemes
      : mergedThemes.filter((t) => t.status === 'live' || t.status === 'coming_soon');
    const artworks = includeNonPublic
      ? mergedArtworks
      : mergedArtworks.filter((a) => a.status === 'live' || a.status === 'coming_soon');
    const customCategories = includeNonPublic
      ? mergedCustomCategories
      : mergedCustomCategories.filter((c) => c.status === 'live' || c.status === 'coming_soon');
    const subtypes = includeNonPublic
      ? mergedSubtypes
      : mergedSubtypes.filter((s) => s.status === 'live' || s.status === 'coming_soon');

    return {
      groups: [...groups].sort((a, b) => a.order - b.order),
      themes: [...themes].sort((a, b) => a.order - b.order),
      artworks: [...artworks].sort((a, b) => a.featuredOrder - b.featuredOrder),
      sizes: [...store.sizes].sort((a, b) => a.slotIndex - b.slotIndex),
      customCategories: [...customCategories].sort((a, b) => a.order - b.order),
      subtypes: [...subtypes].sort((a, b) => a.order - b.order),
    };
  }

  await ensureFirestoreSeeded();

  const [gSnap, tSnap, aSnap, sSnap, cSnap, subSnap] = await Promise.all([
    db.collection('groups').get(),
    db.collection('themes').get(),
    db.collection('artworks').get(),
    db.collection('sizes').get(),
    db.collection('customCategories').get(),
    db.collection('subtypes').get(),
  ]);

  const filterStatus = <T extends { status: string }>(arr: T[]) =>
    includeNonPublic ? arr : arr.filter((x) => x.status === 'live' || x.status === 'coming_soon');

  const groups = gSnap.docs
    .map((d) => d.data() as GroupRecord)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const themes = tSnap.docs
    .map((d) => d.data() as ThemeRecord)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  // Variants are embedded canonically inside each artwork doc (no duplicate subcollection)
  const artworks = aSnap.docs
    .map((d) => d.data() as ArtworkRecord)
    .sort((a, b) => (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999));
  const sizes = (sSnap.empty ? SEED_SIZES : sSnap.docs.map((d) => d.data() as MasterSize)).sort(
    (a, b) => (a.slotIndex ?? 999) - (b.slotIndex ?? 999)
  );
  const customCategories = cSnap.docs
    .map((d) => d.data() as CustomCategoryRecord)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  const subtypes = subSnap.docs
    .map((d) => d.data() as SubtypeRecord)
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

  return {
    groups: filterStatus(groups),
    themes: filterStatus(themes),
    artworks: filterStatus(artworks),
    sizes,
    customCategories: filterStatus(customCategories),
    subtypes: filterStatus(subtypes),
  };
}

function parseFirestoreRestValue(val: Record<string, unknown>): unknown {
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return val.booleanValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] })?.values || [];
    return arr.map(parseFirestoreRestValue);
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreRestValue(v);
    }
    return out;
  }
  return null;
}

async function fetchPublicDocFromRest<T>(
  collectionName: string,
  docId: string
): Promise<Partial<T> | null> {
  if (process.env.NODE_ENV === 'test') return null;
  const pid = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!pid) return null;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/${collectionName}/${docId}`,
      { signal: AbortSignal.timeout(2000), cache: 'no-store' }
    );
    if (!res.ok) return null;
    const rawText = await res.text();
    if (!rawText || !rawText.trim()) return null;
    const json = JSON.parse(rawText) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      out[k] = parseFirestoreRestValue(v);
    }
    return out as Partial<T>;
  } catch {
    return null;
  }
}

async function fetchPublicSiteSettingsFromRest(): Promise<Partial<SiteSettingsHome> | null> {
  return fetchPublicDocFromRest<SiteSettingsHome>('siteSettings', 'home');
}

export async function getSiteSettings(): Promise<SiteSettingsHome> {
  // Default Rule ON: Zero Firestore reads for siteSettings / notificationSettings / branding
  if (getUseDefaultSettingsRule()) {
    return {
      ...structuredClone(SEED_SITE_SETTINGS),
      useDefaultSettingsRule: true,
    };
  }

  if (isCacheEnabled()) {
    const cached = getRepoCache().siteSettings;
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

  const db = getAdminDb();
  let resolved: SiteSettingsHome;
  if (!db) {
    const localHasFile = fs.existsSync(LOCAL_STORE_PATH);
    const localSettings = readLocalStore().siteSettings;
    if (localHasFile) {
      resolved = { ...SEED_SITE_SETTINGS, ...localSettings, useDefaultSettingsRule: false };
    } else {
      const restSettings = await fetchPublicSiteSettingsFromRest();
      resolved = {
        ...SEED_SITE_SETTINGS,
        ...localSettings,
        ...(restSettings || {}),
        useDefaultSettingsRule: false,
      };
    }
  } else {
    const snap = await db.collection('siteSettings').doc('home').get();
    resolved = snap.exists
      ? {
          ...SEED_SITE_SETTINGS,
          ...(snap.data() as Partial<SiteSettingsHome>),
          useDefaultSettingsRule: false,
        }
      : { ...SEED_SITE_SETTINGS, useDefaultSettingsRule: false };
  }

  if (isCacheEnabled()) {
    getRepoCache().siteSettings = {
      data: resolved,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    };
  }
  return resolved;
}

export async function getWorkshopsData(includeDraft = false) {
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = includeDraft ? cache.workshopsAll : cache.workshopsPublic;
    if (entry && entry.expiresAt > Date.now()) {
      return entry.data;
    }
  }
  const data = await _fetchWorkshopsData(includeDraft);
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = { data, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS };
    if (includeDraft) cache.workshopsAll = entry;
    else cache.workshopsPublic = entry;
  }
  return data;
}

async function _fetchWorkshopsData(includeDraft = false) {
  const db = getAdminDb();
  if (!db) {
    const localHasFile = fs.existsSync(LOCAL_STORE_PATH);
    const store = readLocalStore();
    if (localHasFile) {
      const config: WorkshopConfig = {
        ...SEED_WORKSHOP_CONFIG,
        ...store.workshopConfig,
      };
      const events = applyWorkshopAutoArchive(store.workshopEvents).sort((a, b) =>
        a.date.localeCompare(b.date)
      );
      return {
        config,
        cities: includeDraft ? store.cities : store.cities.filter((c) => c.active),
        events: includeDraft
          ? events
          : events.filter((e) => e.status === 'live' || e.status === 'archived'),
      };
    }
    const [restCfg, restCities, restEvents] = await Promise.all([
      fetchPublicDocFromRest<WorkshopConfig>('workshops', 'config'),
      fetchPublicCollectionFromRest<CityRecord>('cities'),
      fetchPublicCollectionFromRest<WorkshopEventRecord>('workshopEvents'),
    ]);
    const config: WorkshopConfig = {
      ...SEED_WORKSHOP_CONFIG,
      ...store.workshopConfig,
      ...(restCfg || {}),
    };
    const mergedCities = mergeById(store.cities, restCities);
    const mergedEvents = applyWorkshopAutoArchive(mergeById(store.workshopEvents, restEvents)).sort(
      (a, b) => a.date.localeCompare(b.date)
    );
    return {
      config,
      cities: includeDraft ? mergedCities : mergedCities.filter((c) => c.active),
      events: includeDraft
        ? mergedEvents
        : mergedEvents.filter((e) => e.status === 'live' || e.status === 'archived'),
    };
  }

  await ensureFirestoreSeeded();

  const [cfgSnap, citySnap, evSnap] = await Promise.all([
    db.collection('workshops').doc('config').get(),
    db.collection('cities').get(),
    db.collection('workshopEvents').get(),
  ]);

  const config: WorkshopConfig = cfgSnap.exists
    ? { ...SEED_WORKSHOP_CONFIG, ...(cfgSnap.data() as Partial<WorkshopConfig>) }
    : SEED_WORKSHOP_CONFIG;
  const allCities = citySnap.docs.map((d) => d.data() as CityRecord);
  const cities = includeDraft ? allCities : allCities.filter((c) => c.active);
  const rawEvents = evSnap.docs.map((d) => d.data() as WorkshopEventRecord);
  const events = applyWorkshopAutoArchive(rawEvents).sort((a, b) => a.date.localeCompare(b.date));

  return {
    config,
    cities,
    events: includeDraft
      ? events
      : events.filter((e) => e.status === 'live' || e.status === 'archived'),
  };
}

export async function getJournalPosts(includeNonLive = false): Promise<JournalPostRecord[]> {
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = includeNonLive ? cache.journalAll : cache.journalPublic;
    if (entry && entry.expiresAt > Date.now()) {
      return entry.data;
    }
  }
  const posts = await _fetchJournalPosts(includeNonLive);
  if (isCacheEnabled()) {
    const cache = getRepoCache();
    const entry = { data: posts, expiresAt: Date.now() + PUBLIC_CACHE_TTL_MS };
    if (includeNonLive) cache.journalAll = entry;
    else cache.journalPublic = entry;
  }
  return posts;
}

async function _fetchJournalPosts(includeNonLive = false): Promise<JournalPostRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const localHasFile = fs.existsSync(LOCAL_STORE_PATH);
    const localPosts = readLocalStore().journal;
    const posts = localHasFile
      ? localPosts
      : mergeById(localPosts, await fetchPublicCollectionFromRest<JournalPostRecord>('journal'));
    const filtered = includeNonLive ? posts : posts.filter((p) => p.status === 'live');
    return [...filtered].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
  }
  await ensureFirestoreSeeded();
  const snap = await db.collection('journal').get();
  const posts = snap.docs.map((d) => d.data() as JournalPostRecord);
  const filtered = includeNonLive ? posts : posts.filter((p) => p.status === 'live');
  return [...filtered].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

// ============================================================================
// USER REFERENCE RESOLUTION & NORMALIZATION (NO DUPLICATE NAME/EMAIL IN DB)
// ============================================================================

async function getUserProfilesByIds(uids: string[]): Promise<Map<string, UserProfileRecord>> {
  const unique = Array.from(new Set(uids.map((u) => u.trim()).filter(Boolean)));
  const result = new Map<string, UserProfileRecord>();
  if (unique.length === 0) return result;

  const db = getAdminDb();
  if (!db) {
    const storeUsers = readLocalStore().users;
    for (const u of storeUsers) {
      if (unique.includes(u.uid)) result.set(u.uid, u);
    }
    return result;
  }

  const now = Date.now();
  const cache = getRepoCache().userProfiles;
  const missing: string[] = [];

  for (const uid of unique) {
    const cached = isCacheEnabled() ? cache.get(uid) : undefined;
    if (cached && cached.expiresAt > now) {
      result.set(uid, cached.data);
    } else {
      missing.push(uid);
    }
  }

  if (missing.length > 0) {
    // Batched getAll reads only the specific referenced user docs (not the full users collection)
    for (let i = 0; i < missing.length; i += 100) {
      const chunk = missing.slice(i, i + 100);
      const refs = chunk.map((uid) => db.collection('users').doc(uid));
      const snaps = await db.getAll(...refs);
      for (const snap of snaps) {
        if (snap.exists) {
          const prof = snap.data() as UserProfileRecord;
          result.set(prof.uid || snap.id, prof);
          if (isCacheEnabled()) {
            cache.set(prof.uid || snap.id, {
              data: prof,
              expiresAt: now + USER_CACHE_TTL_MS,
            });
          }
        }
      }
    }
  }

  return result;
}

function hasStoredUserDoc(uid: string): boolean {
  return readLocalStore().users.some((u) => u.uid === uid);
}

async function hydrateUserFieldsOnRecords<
  T extends {
    userId?: string | null;
    customerName?: string;
    email?: string;
    customerEmail?: string;
    whatsappNumber?: string;
    instagramId?: string;
  },
>(records: T[], emailField: 'email' | 'customerEmail' = 'email'): Promise<T[]> {
  const neededUids = records
    .filter(
      (r) =>
        r.userId &&
        (!r.customerName || !r[emailField] || !r.whatsappNumber)
    )
    .map((r) => r.userId as string);

  if (neededUids.length === 0) return records;
  const userMap = await getUserProfilesByIds(neededUids);

  return records.map((rec) => {
    if (!rec.userId) return rec;
    const u = userMap.get(rec.userId);
    if (!u) return rec;
    return {
      ...rec,
      customerName: rec.customerName || u.displayName || 'Collector',
      [emailField]: rec[emailField] || u.email || '',
      ...(rec.whatsappNumber === undefined && u.whatsappNumber
        ? { whatsappNumber: u.whatsappNumber }
        : {}),
      ...(rec.instagramId === undefined && u.instagramId
        ? { instagramId: u.instagramId }
        : {}),
    };
  });
}

function buildNormalizedDbDoc<T extends Record<string, unknown>>(
  record: T,
  hasUserId: boolean,
  isFirestore: boolean
): Record<string, unknown> {
  const clean = stripUndefinedDeep(record) as Record<string, unknown>;
  if (hasUserId && (isFirestore || (typeof clean.userId === 'string' && hasStoredUserDoc(clean.userId)))) {
    // User identity lives canonically on users/{userId}; avoid duplicating name & email in secondary tables
    delete clean.customerName;
    delete clean.email;
    delete clean.customerEmail;
  }
  return clean;
}

// ============================================================================
// ENQUIRIES & SUBSCRIBERS
// ============================================================================

export async function createEnquiry(
  input: Omit<EnquiryRecord, 'id' | 'status' | 'createdAt'>
): Promise<EnquiryRecord> {
  const record: EnquiryRecord = {
    ...input,
    id: `enq_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const toSave = buildNormalizedDbDoc(
      record as unknown as Record<string, unknown>,
      Boolean(record.userId),
      false
    ) as unknown as EnquiryRecord;
    store.enquiries.unshift(toSave);
    writeLocalStore(store);
    return record;
  }

  const dbDoc = buildNormalizedDbDoc(
    record as unknown as Record<string, unknown>,
    Boolean(record.userId),
    true
  );
  await db.collection('enquiries').doc(record.id).set(dbDoc);
  return record;
}

export async function listEnquiries(): Promise<EnquiryRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const raw = [...readLocalStore().enquiries]
      .filter((e) => e.type === 'order_request' || e.type === 'consultation')
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return hydrateUserFieldsOnRecords(raw, 'email');
  }
  const snap = await db.collection('enquiries').orderBy('createdAt', 'desc').get();
  const raw = snap.docs
    .map((d) => d.data() as EnquiryRecord)
    .filter((e) => e.type === 'order_request' || e.type === 'consultation');
  return hydrateUserFieldsOnRecords(raw, 'email');
}

export async function createWorkshopRegistration(
  input: Omit<WorkshopRegistrationRecord, 'id' | 'status' | 'createdAt'>
): Promise<WorkshopRegistrationRecord> {
  const record: WorkshopRegistrationRecord = {
    ...input,
    id: `wsreg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const toSave = buildNormalizedDbDoc(
      record as unknown as Record<string, unknown>,
      Boolean(record.userId),
      false
    ) as unknown as WorkshopRegistrationRecord;
    store.workshopRegistrations.unshift(toSave);
    writeLocalStore(store);
    return record;
  }

  const dbDoc = buildNormalizedDbDoc(
    record as unknown as Record<string, unknown>,
    Boolean(record.userId),
    true
  );
  await db.collection('workshopRegistrations').doc(record.id).set(dbDoc);
  return record;
}

export async function listWorkshopRegistrations(): Promise<WorkshopRegistrationRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const raw = [...readLocalStore().workshopRegistrations].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return hydrateUserFieldsOnRecords(raw, 'email');
  }
  const snap = await db.collection('workshopRegistrations').orderBy('createdAt', 'desc').get();
  return hydrateUserFieldsOnRecords(
    snap.docs.map((d) => d.data() as WorkshopRegistrationRecord),
    'email'
  );
}

export async function listWorkshopRegistrationsForUser(
  uid: string,
  email?: string
): Promise<WorkshopRegistrationRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const all = await listWorkshopRegistrations();
    const cleanEmail = email?.trim().toLowerCase();
    return all.filter(
      (r) => r.userId === uid || (cleanEmail && r.email?.trim().toLowerCase() === cleanEmail)
    );
  }
  const byUidSnap = await db
    .collection('workshopRegistrations')
    .where('userId', '==', uid)
    .get();
  const map = new Map<string, WorkshopRegistrationRecord>();
  for (const d of byUidSnap.docs) {
    const rec = d.data() as WorkshopRegistrationRecord;
    map.set(rec.id, rec);
  }
  const cleanEmail = email?.trim().toLowerCase();
  if (cleanEmail) {
    const byEmailSnap = await db
      .collection('workshopRegistrations')
      .where('email', '==', cleanEmail)
      .get();
    for (const d of byEmailSnap.docs) {
      const rec = d.data() as WorkshopRegistrationRecord;
      if (!map.has(rec.id)) map.set(rec.id, rec);
    }
  }
  const hydrated = await hydrateUserFieldsOnRecords(Array.from(map.values()), 'email');
  return hydrated.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateWorkshopRegistrationStatus(
  id: string,
  status: WorkshopRegistrationStatus,
  linkedOrderRef?: string
): Promise<void> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const target = store.workshopRegistrations.find((r) => r.id === id);
    if (target) {
      target.status = status;
      if (linkedOrderRef) target.linkedOrderRef = linkedOrderRef;
      writeLocalStore(store);
    }
    return;
  }
  await db
    .collection('workshopRegistrations')
    .doc(id)
    .update({ status, ...(linkedOrderRef ? { linkedOrderRef } : {}) });
}

export async function createContactMessage(
  input: Omit<ContactMessageRecord, 'id' | 'status' | 'createdAt'>
): Promise<ContactMessageRecord> {
  const cleanInput: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (v !== undefined) cleanInput[k] = v;
  }
  const record: ContactMessageRecord = {
    ...(cleanInput as Omit<ContactMessageRecord, 'id' | 'status' | 'createdAt'>),
    id: `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const toSave = buildNormalizedDbDoc(
      record as unknown as Record<string, unknown>,
      Boolean(record.userId),
      false
    ) as unknown as ContactMessageRecord;
    store.contactMessages.unshift(toSave);
    writeLocalStore(store);
    return record;
  }

  const dbDoc = buildNormalizedDbDoc(
    record as unknown as Record<string, unknown>,
    Boolean(record.userId),
    true
  );
  await db.collection('contactMessages').doc(record.id).set(dbDoc);
  return record;
}

export async function listContactMessages(): Promise<ContactMessageRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const raw = [...readLocalStore().contactMessages].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
    return hydrateUserFieldsOnRecords(raw, 'email');
  }
  const snap = await db.collection('contactMessages').orderBy('createdAt', 'desc').get();
  return hydrateUserFieldsOnRecords(
    snap.docs.map((d) => d.data() as ContactMessageRecord),
    'email'
  );
}

export async function updateContactMessageStatus(
  id: string,
  status: ContactMessageStatus
): Promise<void> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const target = store.contactMessages.find((m) => m.id === id);
    if (target) {
      target.status = status;
      writeLocalStore(store);
    }
    return;
  }
  await db.collection('contactMessages').doc(id).update({ status });
}

export async function updateEnquiryStatus(
  id: string,
  status: EnquiryRecord['status'],
  linkedOrderRef?: string
): Promise<void> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const target = store.enquiries.find((e) => e.id === id);
    if (target) {
      target.status = status;
      if (linkedOrderRef) target.linkedOrderRef = linkedOrderRef;
      writeLocalStore(store);
    }
    return;
  }
  await db
    .collection('enquiries')
    .doc(id)
    .update({ status, ...(linkedOrderRef ? { linkedOrderRef } : {}) });
}

export async function upsertSubscriber(
  email: string,
  artworkOrThemeSlug?: string
): Promise<SubscriberRecord> {
  const normalized = email.trim().toLowerCase();
  const id = Buffer.from(normalized).toString('base64url');
  const record: SubscriberRecord = {
    id,
    email: normalized,
    artworkOrThemeSlug,
    consentGiven: true,
    status: 'active',
    createdAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.subscribers.findIndex((s) => s.email === normalized);
    if (idx >= 0) {
      store.subscribers[idx] = { ...store.subscribers[idx], ...record };
    } else {
      store.subscribers.unshift(record);
    }
    writeLocalStore(store);
    return record;
  }

  await db.collection('subscribers').doc(id).set(record, { merge: true });
  return record;
}

export async function unsubscribeEmail(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  const id = Buffer.from(normalized).toString('base64url');
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const target = store.subscribers.find((s) => s.email === normalized);
    if (!target) return false;
    target.status = 'unsubscribed';
    target.unsubscribedAt = new Date().toISOString();
    writeLocalStore(store);
    return true;
  }
  const ref = db.collection('subscribers').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.update({ status: 'unsubscribed', unsubscribedAt: new Date().toISOString() });
  return true;
}

export async function listSubscribers(): Promise<SubscriberRecord[]> {
  const db = getAdminDb();
  if (!db) return readLocalStore().subscribers;
  const snap = await db.collection('subscribers').orderBy('createdAt', 'desc').get();
  return snap.docs.map((d) => d.data() as SubscriberRecord);
}

// ============================================================================
// ORDERS, PAYMENTS & AUDIT LOG
// ============================================================================

async function generateNextOrderRef(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `RCA-${year}-`;
  const nextPrefix = `RCA-${year + 1}-`;
  const db = getAdminDb();
  if (!db) {
    const existing = readLocalStore().orders;
    const maxNum = existing
      .filter((o) => o.orderRef.startsWith(prefix))
      .reduce((max, o) => {
        const n = Number.parseInt(o.orderRef.replace(prefix, ''), 10);
        return Number.isFinite(n) && n > max ? n : max;
      }, 0);
    return `${prefix}${String(maxNum + 1).padStart(4, '0')}`;
  }

  // Single-read query instead of scanning the entire orders collection
  const snap = await db
    .collection('orders')
    .where('orderRef', '>=', prefix)
    .where('orderRef', '<', nextPrefix)
    .orderBy('orderRef', 'desc')
    .limit(1)
    .get();
  if (snap.empty) return `${prefix}0001`;
  const topRef = String((snap.docs[0].data() as { orderRef?: string }).orderRef || '');
  const n = Number.parseInt(topRef.replace(prefix, ''), 10);
  const nextNum = Number.isFinite(n) ? n + 1 : 1;
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

export async function createOrder(params: {
  enquiryId?: string | null;
  workshopRegistrationId?: string | null;
  userId?: string | null;
  customerName: string;
  customerEmail?: string;
  instagramId: string;
  whatsappNumber: string;
  deliveryName: string;
  deliveryAddress: string;
  pincode: string;
  city: string;
  state: string;
  deliveryPhone: string;
  items: Omit<OrderLineItem, 'lineTotalInr'>[];
  shippingInr: number;
  discountInr: number;
  notes: string;
  actorEmail: string;
}): Promise<OrderRecord> {
  const orderRef = await generateNextOrderRef();
  const items: OrderLineItem[] = params.items.map((item) => ({
    ...item,
    lineTotalInr: Math.max(1, item.quantity) * Math.max(0, Math.round(item.unitAmountInr)),
  }));
  const totals = calculateOrderTotals({
    items,
    shippingInr: params.shippingInr,
    discountInr: params.discountInr,
  });
  const now = new Date().toISOString();
  const order: OrderRecord = {
    id: `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    orderRef,
    enquiryId: params.enquiryId ?? null,
    workshopRegistrationId: params.workshopRegistrationId ?? null,
    userId: params.userId ?? null,
    customerName: params.customerName,
    customerEmail: params.customerEmail,
    instagramId: params.instagramId,
    whatsappNumber: params.whatsappNumber,
    deliveryName: params.deliveryName,
    deliveryAddress: params.deliveryAddress,
    pincode: params.pincode,
    city: params.city,
    state: params.state,
    deliveryPhone: params.deliveryPhone,
    items,
    subtotalInr: totals.subtotalInr,
    shippingInr: totals.shippingInr,
    discountInr: totals.discountInr,
    totalInr: totals.totalInr,
    paidAmountInr: 0,
    outstandingInr: totals.totalInr,
    status: 'confirmed',
    notes: params.notes,
    createdAt: now,
    updatedAt: now,
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const toSave = buildNormalizedDbDoc(
      order as unknown as Record<string, unknown>,
      Boolean(order.userId),
      false
    ) as unknown as OrderRecord;
    store.orders.unshift(toSave);
    store.audit.unshift({
      id: `aud_${Date.now()}`,
      orderId: order.id,
      actorEmail: params.actorEmail,
      action: 'order_created',
      details: `Created order ${order.orderRef} for ₹${order.totalInr}`,
      createdAt: now,
    });
    if (params.enquiryId) {
      const enq = store.enquiries.find((e) => e.id === params.enquiryId);
      if (enq) {
        enq.status = 'converted_to_order';
        enq.linkedOrderRef = order.orderRef;
      }
    }
    if (params.workshopRegistrationId) {
      const ws = store.workshopRegistrations.find((w) => w.id === params.workshopRegistrationId);
      if (ws) {
        ws.status = 'confirmed';
        ws.linkedOrderRef = order.orderRef;
      }
    }
    writeLocalStore(store);
    return order;
  }

  const dbDoc = buildNormalizedDbDoc(
    order as unknown as Record<string, unknown>,
    Boolean(order.userId),
    true
  );
  await db.collection('orders').doc(order.id).set(dbDoc);
  await appendAuditLog(order.id, params.actorEmail, 'order_created', `Created ${order.orderRef}`);
  if (params.enquiryId) {
    await updateEnquiryStatus(params.enquiryId, 'converted_to_order', order.orderRef);
  }
  if (params.workshopRegistrationId) {
    await updateWorkshopRegistrationStatus(params.workshopRegistrationId, 'confirmed', order.orderRef);
  }
  return order;
}

export function hydrateOrderInLocalStore(order: OrderRecord): void {
  if (!order?.id || !order?.orderRef) return;
  const store = readLocalStore();
  const idx = store.orders.findIndex((o) => o.id === order.id);
  if (idx < 0) {
    store.orders.unshift(order);
    writeLocalStore(store);
  }
}

async function fetchOrderViaFirestoreRestById(
  orderId: string,
  bearerToken?: string
): Promise<OrderRecord | null> {
  const pid = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!pid || !bearerToken) return null;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/orders/${encodeURIComponent(orderId)}`,
      {
        headers: { Authorization: `Bearer ${bearerToken}` },
        signal: AbortSignal.timeout(3000),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const rawText = await res.text();
    if (!rawText || !rawText.trim()) return null;
    const json = JSON.parse(rawText) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      out[k] = parseFirestoreRestValue(v);
    }
    const order = out as unknown as OrderRecord;
    if (order?.id) hydrateOrderInLocalStore(order);
    return order?.id ? order : null;
  } catch {
    return null;
  }
}

async function fetchOrderViaFirestoreRestByRef(
  orderRef: string,
  bearerToken?: string
): Promise<OrderRecord | null> {
  const pid = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  if (!pid || !bearerToken) return null;
  try {
    const res = await fetch(
      `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents:runQuery`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${bearerToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'orders' }],
            where: {
              fieldFilter: {
                field: { fieldPath: 'orderRef' },
                op: 'EQUAL',
                value: { stringValue: orderRef.trim().toUpperCase() },
              },
            },
            limit: 1,
          },
        }),
        signal: AbortSignal.timeout(3000),
        cache: 'no-store',
      }
    );
    if (!res.ok) return null;
    const rows = (await res.json()) as {
      document?: { fields?: Record<string, Record<string, unknown>> };
    }[];
    const fields = rows[0]?.document?.fields;
    if (!fields) return null;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = parseFirestoreRestValue(v);
    }
    const order = out as unknown as OrderRecord;
    if (order?.id) hydrateOrderInLocalStore(order);
    return order?.id ? order : null;
  } catch {
    return null;
  }
}

export async function listOrders(): Promise<OrderRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const raw = [...readLocalStore().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return hydrateUserFieldsOnRecords(raw, 'customerEmail');
  }
  const snap = await db.collection('orders').orderBy('createdAt', 'desc').get();
  return hydrateUserFieldsOnRecords(
    snap.docs.map((d) => d.data() as OrderRecord),
    'customerEmail'
  );
}

export async function listOrdersWithPayments(): Promise<
  (OrderRecord & { payments: PaymentRecord[]; audit: AuditEntry[] })[]
> {
  const db = getAdminDb();
  const orders = await listOrders();
  if (!db) {
    const store = readLocalStore();
    return orders.map((order) => ({
      ...order,
      payments: store.payments
        .filter((p) => p.orderId === order.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      audit: [],
    }));
  }

  // Single collectionGroup query instead of N separate per-order subcollection queries + 0 audit reads on load
  const payMap = new Map<string, PaymentRecord[]>();
  try {
    const paySnap = await db.collectionGroup('payments').get();
    for (const d of paySnap.docs) {
      const p = d.data() as PaymentRecord;
      if (!p?.orderId) continue;
      const list = payMap.get(p.orderId) || [];
      list.push(p);
      payMap.set(p.orderId, list);
    }
  } catch {
    // Fallback if collectionGroup query isn't indexed/available
    const perOrder = await Promise.all(
      orders.map(async (o) => ({ id: o.id, payments: await listOrderPayments(o.id) }))
    );
    for (const item of perOrder) payMap.set(item.id, item.payments);
  }

  return orders.map((order) => ({
    ...order,
    payments: (payMap.get(order.id) || []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    audit: [],
  }));
}

export async function getOrderByRef(
  orderRef: string,
  bearerToken?: string
): Promise<OrderRecord | null> {
  const clean = orderRef.trim().toUpperCase();
  const db = getAdminDb();
  if (!db) {
    const local = readLocalStore().orders.find((o) => o.orderRef.toUpperCase() === clean) ?? null;
    if (local) {
      const [hydrated] = await hydrateUserFieldsOnRecords([local], 'customerEmail');
      return hydrated;
    }
    return await fetchOrderViaFirestoreRestByRef(clean, bearerToken);
  }
  const snap = await db.collection('orders').where('orderRef', '==', clean).limit(1).get();
  if (snap.empty) return null;
  const [hydrated] = await hydrateUserFieldsOnRecords(
    [snap.docs[0].data() as OrderRecord],
    'customerEmail'
  );
  return hydrated;
}

export async function getOrderById(
  orderId: string,
  bearerToken?: string
): Promise<OrderRecord | null> {
  const db = getAdminDb();
  if (!db) {
    const local = readLocalStore().orders.find((o) => o.id === orderId) ?? null;
    if (local) {
      const [hydrated] = await hydrateUserFieldsOnRecords([local], 'customerEmail');
      return hydrated;
    }
    return await fetchOrderViaFirestoreRestById(orderId, bearerToken);
  }
  const snap = await db.collection('orders').doc(orderId).get();
  if (!snap.exists) return null;
  const [hydrated] = await hydrateUserFieldsOnRecords(
    [snap.data() as OrderRecord],
    'customerEmail'
  );
  return hydrated;
}

export async function updateOrderDetails(
  orderId: string,
  patch: Partial<Pick<OrderRecord, 'status' | 'shippingInr' | 'discountInr' | 'notes'>>,
  actorEmail: string
): Promise<OrderRecord | null> {
  const existing = await getOrderById(orderId);
  if (!existing) return null;

  const shippingInr = patch.shippingInr ?? existing.shippingInr;
  const discountInr = patch.discountInr ?? existing.discountInr;
  const totals = calculateOrderTotals({
    items: existing.items,
    shippingInr,
    discountInr,
  });
  const payments = await listOrderPayments(orderId);
  const paymentState = recomputeOrderPaymentState(
    totals.totalInr,
    payments,
    patch.status ?? existing.status
  );

  const updated: OrderRecord = {
    ...existing,
    shippingInr: totals.shippingInr,
    discountInr: totals.discountInr,
    subtotalInr: totals.subtotalInr,
    totalInr: totals.totalInr,
    paidAmountInr: paymentState.paidAmountInr,
    outstandingInr: paymentState.outstandingInr,
    status: patch.status ?? paymentState.nextStatus,
    notes: patch.notes ?? existing.notes,
    updatedAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.orders.findIndex((o) => o.id === orderId);
    if (idx >= 0) store.orders[idx] = updated;
    store.audit.unshift({
      id: `aud_${Date.now()}`,
      orderId,
      actorEmail,
      action: 'order_updated',
      details: `Status=${updated.status}, Total=₹${updated.totalInr}, Shipping=₹${updated.shippingInr}`,
      createdAt: updated.updatedAt,
    });
    writeLocalStore(store);
    return updated;
  }

  const dbDoc = buildNormalizedDbDoc(
    updated as unknown as Record<string, unknown>,
    Boolean(updated.userId),
    true
  );
  await db.collection('orders').doc(orderId).set(dbDoc);
  await appendAuditLog(
    orderId,
    actorEmail,
    'order_updated',
    `Status=${updated.status}, Total=₹${updated.totalInr}`
  );
  return updated;
}

export async function createPaymentRecord(
  payment: Omit<PaymentRecord, 'id' | 'createdAt' | 'updatedAt'>
): Promise<PaymentRecord> {
  const now = new Date().toISOString();
  const full: PaymentRecord = {
    ...payment,
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now,
    updatedAt: now,
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.payments.unshift(full);
    writeLocalStore(store);
    return full;
  }

  await db.collection('orders').doc(payment.orderId).collection('payments').doc(full.id).set(full);
  return full;
}

export async function updatePaymentRecord(
  orderId: string,
  paymentId: string,
  patch: Partial<PaymentRecord>
): Promise<PaymentRecord | null> {
  const now = new Date().toISOString();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.payments.findIndex((p) => p.id === paymentId && p.orderId === orderId);
    if (idx < 0) return null;
    const updated: PaymentRecord = { ...store.payments[idx], ...patch, updatedAt: now };
    store.payments[idx] = updated;
    writeLocalStore(store);
    return updated;
  }

  const ref = db.collection('orders').doc(orderId).collection('payments').doc(paymentId);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const updated: PaymentRecord = { ...(snap.data() as PaymentRecord), ...patch, updatedAt: now };
  await ref.set(updated, { merge: true });
  return updated;
}

export async function listOrderPayments(orderId: string): Promise<PaymentRecord[]> {
  const db = getAdminDb();
  if (!db) {
    return readLocalStore()
      .payments.filter((p) => p.orderId === orderId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const snap = await db
    .collection('orders')
    .doc(orderId)
    .collection('payments')
    .orderBy('createdAt', 'desc')
    .get();
  return snap.docs.map((d) => d.data() as PaymentRecord);
}

export async function listOrderAuditLogs(orderId: string): Promise<AuditEntry[]> {
  const db = getAdminDb();
  if (!db) {
    return readLocalStore()
      .audit.filter((a) => a.orderId === orderId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }
  const snap = await db
    .collection('orders')
    .doc(orderId)
    .collection('audit')
    .orderBy('createdAt', 'desc')
    .get();
  return snap.docs.map((d) => d.data() as AuditEntry);
}

export async function appendAuditLog(
  orderId: string,
  actorEmail: string,
  action: string,
  details: string
): Promise<void> {
  const entry: AuditEntry = {
    id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    orderId,
    actorEmail,
    action,
    details,
    createdAt: new Date().toISOString(),
  };

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.audit.unshift(entry);
    writeLocalStore(store);
    return;
  }
  await db.collection('orders').doc(orderId).collection('audit').doc(entry.id).set(entry);
}

/**
 * Transactional update of payment status + recomputation of order paidAmount/outstanding/status.
 */
export async function markPaymentAndRecomputeOrder(params: {
  orderId: string;
  paymentId: string;
  status: PaymentRecord['status'];
  razorpayPaymentId?: string;
  razorpayEventId?: string;
  manuallyVerified?: boolean;
  verifiedByEmail?: string;
  verificationNote?: string;
  rejectedReason?: string;
  auditAction: string;
  auditDetails: string;
}): Promise<{ order: OrderRecord; payment: PaymentRecord } | null> {
  const db = getAdminDb();
  const now = new Date().toISOString();

  if (!db) {
    const store = readLocalStore();
    const orderIdx = store.orders.findIndex((o) => o.id === params.orderId);
    const payIdx = store.payments.findIndex((p) => p.id === params.paymentId && p.orderId === params.orderId);
    if (orderIdx < 0 || payIdx < 0) return null;

    const updatedPayment: PaymentRecord = {
      ...store.payments[payIdx],
      status: params.status,
      ...(params.razorpayPaymentId ? { razorpayPaymentId: params.razorpayPaymentId } : {}),
      ...(params.razorpayEventId ? { razorpayEventId: params.razorpayEventId } : {}),
      ...(params.manuallyVerified !== undefined ? { manuallyVerified: params.manuallyVerified } : {}),
      ...(params.verifiedByEmail ? { verifiedByEmail: params.verifiedByEmail } : {}),
      ...(params.verificationNote ? { verificationNote: params.verificationNote } : {}),
      ...(params.rejectedReason ? { rejectedReason: params.rejectedReason } : {}),
      updatedAt: now,
    };
    store.payments[payIdx] = updatedPayment;

    const allPayments = store.payments.filter((p) => p.orderId === params.orderId);
    const order = store.orders[orderIdx];
    const computed = recomputeOrderPaymentState(order.totalInr, allPayments, order.status);

    const updatedOrder: OrderRecord = {
      ...order,
      paidAmountInr: computed.paidAmountInr,
      outstandingInr: computed.outstandingInr,
      status: computed.nextStatus,
      updatedAt: now,
    };
    store.orders[orderIdx] = updatedOrder;
    store.audit.unshift({
      id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      orderId: order.id,
      actorEmail: params.verifiedByEmail || 'system/webhook',
      action: params.auditAction,
      details: params.auditDetails,
      createdAt: now,
    });
    writeLocalStore(store);
    return { order: updatedOrder, payment: updatedPayment };
  }

  return await db.runTransaction(async (tx) => {
    const orderRef = db.collection('orders').doc(params.orderId);
    const payRef = orderRef.collection('payments').doc(params.paymentId);
    const [orderSnap, paySnap, allPaysSnap] = await Promise.all([
      tx.get(orderRef),
      tx.get(payRef),
      tx.get(orderRef.collection('payments')),
    ]);

    if (!orderSnap.exists || !paySnap.exists) return null;
    const order = orderSnap.data() as OrderRecord;
    const existingPay = paySnap.data() as PaymentRecord;

    const updatedPayment: PaymentRecord = {
      ...existingPay,
      status: params.status,
      ...(params.razorpayPaymentId ? { razorpayPaymentId: params.razorpayPaymentId } : {}),
      ...(params.razorpayEventId ? { razorpayEventId: params.razorpayEventId } : {}),
      ...(params.manuallyVerified !== undefined ? { manuallyVerified: params.manuallyVerified } : {}),
      ...(params.verifiedByEmail ? { verifiedByEmail: params.verifiedByEmail } : {}),
      ...(params.verificationNote ? { verificationNote: params.verificationNote } : {}),
      ...(params.rejectedReason ? { rejectedReason: params.rejectedReason } : {}),
      updatedAt: now,
    };

    const allPayments = allPaysSnap.docs.map((d) =>
      d.id === params.paymentId ? updatedPayment : (d.data() as PaymentRecord)
    );
    const computed = recomputeOrderPaymentState(order.totalInr, allPayments, order.status);

    const updatedOrder: OrderRecord = {
      ...order,
      paidAmountInr: computed.paidAmountInr,
      outstandingInr: computed.outstandingInr,
      status: computed.nextStatus,
      updatedAt: now,
    };

    const dbOrderDoc = buildNormalizedDbDoc(
      updatedOrder as unknown as Record<string, unknown>,
      Boolean(updatedOrder.userId),
      true
    );
    tx.set(payRef, updatedPayment);
    tx.set(orderRef, dbOrderDoc);
    const auditRef = orderRef.collection('audit').doc(`aud_${Date.now()}`);
    tx.set(auditRef, {
      id: auditRef.id,
      orderId: order.id,
      actorEmail: params.verifiedByEmail || 'system/webhook',
      action: params.auditAction,
      details: params.auditDetails,
      createdAt: now,
    });

    const [hydratedOrder] = await hydrateUserFieldsOnRecords([updatedOrder], 'customerEmail');
    return { order: hydratedOrder, payment: updatedPayment };
  });
}

// ============================================================================
// ADMIN CONTENT MUTATIONS
// ============================================================================

export async function saveArtwork(artwork: ArtworkRecord): Promise<void> {
  const clean = stripUndefinedDeep(artwork);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.artworks.findIndex((a) => a.id === clean.id);
    if (idx >= 0) store.artworks[idx] = clean;
    else store.artworks.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('artworks').doc(clean.id).set(clean);
}

export async function saveGroup(group: GroupRecord): Promise<void> {
  const clean = stripUndefinedDeep(group);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.groups.findIndex((g) => g.id === clean.id);
    if (idx >= 0) store.groups[idx] = clean;
    else store.groups.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('groups').doc(clean.id).set(clean);
}

export async function deleteGroup(id: string): Promise<void> {
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.groups = store.groups.filter((g) => g.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('groups').doc(id).delete();
}

export async function saveCustomCategory(cat: CustomCategoryRecord): Promise<void> {
  const clean = stripUndefinedDeep(cat);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.customCategories.findIndex((c) => c.id === clean.id);
    if (idx >= 0) store.customCategories[idx] = clean;
    else store.customCategories.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('customCategories').doc(clean.id).set(clean);
}

export async function deleteCustomCategory(id: string): Promise<void> {
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.customCategories = store.customCategories.filter((c) => c.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('customCategories').doc(id).delete();
}

export async function saveTheme(theme: ThemeRecord): Promise<void> {
  const clean = stripUndefinedDeep(theme);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.themes.findIndex((t) => t.id === clean.id);
    if (idx >= 0) store.themes[idx] = clean;
    else store.themes.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('themes').doc(clean.id).set(clean);
}

export async function saveSubtype(subtype: SubtypeRecord): Promise<void> {
  const clean = stripUndefinedDeep(subtype);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    if (!Array.isArray(store.subtypes)) store.subtypes = [];
    const idx = store.subtypes.findIndex((s) => s.id === clean.id);
    if (idx >= 0) store.subtypes[idx] = clean;
    else store.subtypes.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('subtypes').doc(clean.id).set(clean);
}

export async function deleteSubtype(id: string): Promise<void> {
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.subtypes = (store.subtypes || []).filter((s) => s.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('subtypes').doc(id).delete();
}

export async function saveSizes(sizes: MasterSize[]): Promise<void> {
  const clean = stripUndefinedDeep(sizes);
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.sizes = clean;
    writeLocalStore(store);
    return;
  }
  const batch = db.batch();
  for (const s of clean) {
    batch.set(db.collection('sizes').doc(s.id), s);
  }
  await batch.commit();
}

export async function saveSiteSettings(
  settings: SiteSettingsHome,
  options?: { resetToDefaultRule?: boolean }
): Promise<void> {
  if (options?.resetToDefaultRule) {
    setUseDefaultSettingsRule(true);
    invalidateSiteSettingsCache();
    return;
  }

  setUseDefaultSettingsRule(false);
  const clean = stripUndefinedDeep({
    ...settings,
    useDefaultSettingsRule: false,
  });
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.siteSettings = clean;
    store.useDefaultSettingsRule = false;
    writeLocalStore(store);
    invalidateSiteSettingsCache();
    return;
  }
  await db.collection('siteSettings').doc('home').set(clean);
  if (isCacheEnabled()) {
    getRepoCache().siteSettings = {
      data: clean,
      expiresAt: Date.now() + SETTINGS_CACHE_TTL_MS,
    };
  }
}

export async function saveWorkshopEvent(ev: WorkshopEventRecord): Promise<void> {
  const clean = stripUndefinedDeep(ev);
  invalidateWorkshopsCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.workshopEvents.findIndex((e) => e.id === clean.id);
    if (idx >= 0) store.workshopEvents[idx] = clean;
    else store.workshopEvents.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('workshopEvents').doc(clean.id).set(clean);
}

export async function saveWorkshopConfig(config: WorkshopConfig): Promise<void> {
  const clean = stripUndefinedDeep(config);
  invalidateWorkshopsCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.workshopConfig = clean;
    writeLocalStore(store);
    return;
  }
  await db.collection('workshops').doc('config').set(clean);
}

export async function saveCity(city: CityRecord): Promise<void> {
  const clean = stripUndefinedDeep(city);
  invalidateWorkshopsCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.cities.findIndex((c) => c.id === clean.id);
    if (idx >= 0) store.cities[idx] = clean;
    else store.cities.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('cities').doc(clean.id).set(clean);
}

export async function deleteCity(id: string): Promise<void> {
  invalidateWorkshopsCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.cities = store.cities.filter((c) => c.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('cities').doc(id).delete();
}

export async function saveJournalPost(post: JournalPostRecord): Promise<void> {
  const clean = stripUndefinedDeep(post);
  invalidateJournalCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const idx = store.journal.findIndex((j) => j.id === clean.id);
    if (idx >= 0) store.journal[idx] = clean;
    else store.journal.push(clean);
    writeLocalStore(store);
    return;
  }
  await db.collection('journal').doc(clean.id).set(clean);
}

export async function deleteArtwork(id: string): Promise<void> {
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.artworks = store.artworks.filter((a) => a.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('artworks').doc(id).delete();
}

export async function deleteTheme(id: string): Promise<void> {
  invalidateCatalogueCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.themes = store.themes.filter((t) => t.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('themes').doc(id).delete();
}

export async function deleteWorkshopEvent(id: string): Promise<void> {
  invalidateWorkshopsCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.workshopEvents = store.workshopEvents.filter((e) => e.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('workshopEvents').doc(id).delete();
}

export async function deleteJournalPost(id: string): Promise<void> {
  invalidateJournalCache();
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.journal = store.journal.filter((j) => j.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('journal').doc(id).delete();
}

// ============================================================================
// USERS (isAdmin in Firestore) & GOOGLE DRIVE MEDIA ASSETS
// ============================================================================

export async function getUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const db = getAdminDb();
  if (!db) {
    return readLocalStore().users.find((u) => u.uid === uid) ?? null;
  }
  const snap = await db.collection('users').doc(uid).get();
  return snap.exists ? (snap.data() as UserProfileRecord) : null;
}

export async function listUsers(): Promise<UserProfileRecord[]> {
  const db = getAdminDb();
  if (!db) {
    return [...readLocalStore().users].sort((a, b) => b.lastLoginAt.localeCompare(a.lastLoginAt));
  }
  const snap = await db.collection('users').orderBy('lastLoginAt', 'desc').get();
  return snap.docs.map((d) => d.data() as UserProfileRecord);
}

export async function listAdminUsers(): Promise<UserProfileRecord[]> {
  const db = getAdminDb();
  if (!db) {
    return readLocalStore().users.filter(
      (u) => u.isAdmin || u.role === 'owner' || u.role === 'editor'
    );
  }
  if (isCacheEnabled()) {
    const cached = getRepoCache().adminUsers;
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }
  // Query ONLY admin accounts (1-2 docs instead of full users collection)
  const snap = await db.collection('users').where('isAdmin', '==', true).get();
  const admins = snap.docs.map((d) => d.data() as UserProfileRecord);
  if (isCacheEnabled()) {
    getRepoCache().adminUsers = {
      data: admins,
      expiresAt: Date.now() + 2 * 60_000,
    };
  }
  return admins;
}

export async function upsertUserOnSignIn(params: {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  allowlistedAdmin: boolean;
  claimRole?: 'owner' | 'editor';
  welcomeEmailSent?: boolean;
  welcomeEmailStatus?: string;
}): Promise<{ profile: UserProfileRecord; isNewUser: boolean }> {
  const now = new Date().toISOString();
  const db = getAdminDb();

  if (!db) {
    const store = readLocalStore();
    const idx = store.users.findIndex((u) => u.uid === params.uid);
    const isNewUser = idx < 0;
    const existing = idx >= 0 ? store.users[idx] : null;

    const isAdmin =
      existing?.isAdmin === true || params.allowlistedAdmin || Boolean(params.claimRole);
    const role: StaffRole =
      existing?.role === 'owner' || params.claimRole === 'owner' || params.allowlistedAdmin
        ? 'owner'
        : existing?.role === 'editor' || params.claimRole === 'editor'
        ? 'editor'
        : isAdmin
        ? 'editor'
        : 'customer';

    const profile: UserProfileRecord = {
      uid: params.uid,
      email: params.email,
      displayName: params.displayName,
      photoURL: params.photoURL ?? existing?.photoURL ?? null,
      isAdmin,
      role,
      favorites: existing?.favorites ?? [],
      ...(existing?.whatsappNumber ? { whatsappNumber: existing.whatsappNumber } : {}),
      ...(existing?.instagramId ? { instagramId: existing.instagramId } : {}),
      ...(existing?.defaultAddress ? { defaultAddress: existing.defaultAddress } : {}),
      ...(existing?.fcmTokens ? { fcmTokens: existing.fcmTokens } : {}),
      welcomeEmailSent: params.welcomeEmailSent ?? existing?.welcomeEmailSent ?? false,
      welcomeEmailStatus: params.welcomeEmailStatus ?? existing?.welcomeEmailStatus,
      createdAt: existing?.createdAt || now,
      lastLoginAt: now,
    };

    if (idx >= 0) store.users[idx] = profile;
    else store.users.unshift(profile);
    writeLocalStore(store);
    return { profile, isNewUser };
  }

  const ref = db.collection('users').doc(params.uid);
  const snap = await ref.get();
  const isNewUser = !snap.exists;
  const existing = snap.exists ? (snap.data() as UserProfileRecord) : null;

  const isAdmin =
    existing?.isAdmin === true || params.allowlistedAdmin || Boolean(params.claimRole);
  const role: StaffRole =
    existing?.role === 'owner' || params.claimRole === 'owner' || params.allowlistedAdmin
      ? 'owner'
      : existing?.role === 'editor' || params.claimRole === 'editor'
      ? 'editor'
      : isAdmin
      ? 'editor'
      : 'customer';

  const profile: UserProfileRecord = {
    uid: params.uid,
    email: params.email,
    displayName: params.displayName,
    photoURL: params.photoURL ?? existing?.photoURL ?? null,
    isAdmin,
    role,
    favorites: existing?.favorites ?? [],
    ...(existing?.whatsappNumber ? { whatsappNumber: existing.whatsappNumber } : {}),
    ...(existing?.instagramId ? { instagramId: existing.instagramId } : {}),
    ...(existing?.defaultAddress ? { defaultAddress: existing.defaultAddress } : {}),
    ...(existing?.fcmTokens ? { fcmTokens: existing.fcmTokens } : {}),
    welcomeEmailSent: params.welcomeEmailSent ?? existing?.welcomeEmailSent ?? false,
    ...(params.welcomeEmailStatus ?? existing?.welcomeEmailStatus
      ? { welcomeEmailStatus: params.welcomeEmailStatus ?? existing?.welcomeEmailStatus }
      : {}),
    createdAt: existing?.createdAt || now,
    lastLoginAt: now,
  };

  await ref.set(profile, { merge: true });
  invalidateUserProfileCache(params.uid);
  return { profile, isNewUser };
}

export async function updateUserAdminAccess(params: {
  uid: string;
  isAdmin: boolean;
  role: StaffRole;
}): Promise<UserProfileRecord | null> {
  const nextRole: StaffRole = params.isAdmin
    ? params.role === 'customer'
      ? 'editor'
      : params.role
    : 'customer';

  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const target = store.users.find((u) => u.uid === params.uid);
    if (!target) return null;
    target.isAdmin = params.isAdmin;
    target.role = nextRole;
    writeLocalStore(store);
    return target;
  }

  const ref = db.collection('users').doc(params.uid);
  const snap = await ref.get();
  if (!snap.exists) return null;
  await ref.update({ isAdmin: params.isAdmin, role: nextRole });
  const updated = (await ref.get()).data() as UserProfileRecord;
  invalidateUserProfileCache(params.uid);
  return updated;
}

export async function updateUserSelfProfile(
  uid: string,
  patch: {
    email?: string;
    displayName?: string;
    whatsappNumber?: string;
    instagramId?: string;
    defaultAddress?: UserProfileRecord['defaultAddress'];
    favorites?: string[];
    toggleFavoriteId?: string;
    addFcmToken?: string;
  }
): Promise<UserProfileRecord | null> {
  const db = getAdminDb();
  const now = new Date().toISOString();

  if (!db) {
    const store = readLocalStore();
    let target = store.users.find((u) => u.uid === uid);
    if (!target) {
      target = {
        uid,
        email: patch.email || '',
        displayName: patch.displayName || 'Collector',
        isAdmin: false,
        role: 'customer',
        favorites: [],
        fcmTokens: [],
        welcomeEmailSent: false,
        createdAt: now,
        lastLoginAt: now,
      };
      store.users.unshift(target);
    }
    if (patch.displayName !== undefined) target.displayName = patch.displayName;
    if (patch.whatsappNumber !== undefined) target.whatsappNumber = patch.whatsappNumber;
    if (patch.instagramId !== undefined) target.instagramId = patch.instagramId;
    if (patch.defaultAddress !== undefined) target.defaultAddress = patch.defaultAddress;
    if (Array.isArray(patch.favorites)) {
      target.favorites = Array.from(new Set(patch.favorites.map(String).filter(Boolean)));
    } else if (patch.toggleFavoriteId) {
      const favs = new Set(target.favorites || []);
      if (favs.has(patch.toggleFavoriteId)) favs.delete(patch.toggleFavoriteId);
      else favs.add(patch.toggleFavoriteId);
      target.favorites = Array.from(favs);
    }
    if (patch.addFcmToken && patch.addFcmToken.trim()) {
      const tokens = new Set(target.fcmTokens || []);
      tokens.add(patch.addFcmToken.trim());
      target.fcmTokens = Array.from(tokens).slice(-10);
    }
    writeLocalStore(store);
    return target;
  }

  const ref = db.collection('users').doc(uid);
  const snap = await ref.get();
  const existing: UserProfileRecord = snap.exists
    ? (snap.data() as UserProfileRecord)
    : {
        uid,
        email: patch.email || '',
        displayName: patch.displayName || 'Collector',
        isAdmin: false,
        role: 'customer',
        favorites: [],
        fcmTokens: [],
        welcomeEmailSent: false,
        createdAt: now,
        lastLoginAt: now,
      };
  const updates: Partial<UserProfileRecord> = {};
  if (patch.displayName !== undefined) updates.displayName = patch.displayName;
  if (patch.whatsappNumber !== undefined) updates.whatsappNumber = patch.whatsappNumber;
  if (patch.instagramId !== undefined) updates.instagramId = patch.instagramId;
  if (patch.defaultAddress !== undefined) updates.defaultAddress = patch.defaultAddress;
  if (Array.isArray(patch.favorites)) {
    updates.favorites = Array.from(new Set(patch.favorites.map(String).filter(Boolean)));
  } else if (patch.toggleFavoriteId) {
    const favs = new Set(existing.favorites || []);
    if (favs.has(patch.toggleFavoriteId)) favs.delete(patch.toggleFavoriteId);
    else favs.add(patch.toggleFavoriteId);
    updates.favorites = Array.from(favs);
  }
  if (patch.addFcmToken && patch.addFcmToken.trim()) {
    const tokens = new Set(existing.fcmTokens || []);
    tokens.add(patch.addFcmToken.trim());
    updates.fcmTokens = Array.from(tokens).slice(-10);
  }
  const merged: UserProfileRecord = { ...existing, ...updates };
  if (snap.exists) {
    await ref.update(stripUndefinedDeep(updates));
  } else {
    await ref.set(stripUndefinedDeep(merged));
  }
  invalidateUserProfileCache(uid);
  return merged;
}

export async function listEnquiriesForUser(uid: string, email?: string): Promise<EnquiryRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const all = await listEnquiries();
    const cleanEmail = email?.trim().toLowerCase();
    return all.filter(
      (e) => e.userId === uid || (cleanEmail && e.email?.trim().toLowerCase() === cleanEmail)
    );
  }
  const byUidSnap = await db.collection('enquiries').where('userId', '==', uid).get();
  const map = new Map<string, EnquiryRecord>();
  for (const d of byUidSnap.docs) {
    const rec = d.data() as EnquiryRecord;
    if (rec.type === 'order_request' || rec.type === 'consultation') {
      map.set(rec.id, rec);
    }
  }
  const cleanEmail = email?.trim().toLowerCase();
  if (cleanEmail) {
    const byEmailSnap = await db.collection('enquiries').where('email', '==', cleanEmail).get();
    for (const d of byEmailSnap.docs) {
      const rec = d.data() as EnquiryRecord;
      if (!map.has(rec.id) && (rec.type === 'order_request' || rec.type === 'consultation')) {
        map.set(rec.id, rec);
      }
    }
  }
  const hydrated = await hydrateUserFieldsOnRecords(Array.from(map.values()), 'email');
  return hydrated.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function listOrdersForUser(uid: string, email?: string): Promise<OrderRecord[]> {
  const db = getAdminDb();
  if (!db) {
    const all = await listOrders();
    const cleanEmail = email?.trim().toLowerCase();
    return all.filter(
      (o) => o.userId === uid || (cleanEmail && o.customerEmail?.trim().toLowerCase() === cleanEmail)
    );
  }
  const byUidSnap = await db.collection('orders').where('userId', '==', uid).get();
  const map = new Map<string, OrderRecord>();
  for (const d of byUidSnap.docs) {
    const rec = d.data() as OrderRecord;
    map.set(rec.id, rec);
  }
  const cleanEmail = email?.trim().toLowerCase();
  if (cleanEmail) {
    const byEmailSnap = await db.collection('orders').where('customerEmail', '==', cleanEmail).get();
    for (const d of byEmailSnap.docs) {
      const rec = d.data() as OrderRecord;
      if (!map.has(rec.id)) map.set(rec.id, rec);
    }
  }
  const hydrated = await hydrateUserFieldsOnRecords(Array.from(map.values()), 'customerEmail');
  return hydrated.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getArtworksByIds(ids: string[]): Promise<ArtworkRecord[]> {
  const unique = Array.from(new Set(ids.map((i) => i.trim()).filter(Boolean)));
  if (unique.length === 0) return [];
  const db = getAdminDb();
  if (!db) {
    const all = await getAllCatalogueData(false);
    const idSet = new Set(unique);
    return all.artworks.filter((a) => idSet.has(a.id));
  }
  if (isCacheEnabled()) {
    const cached = getRepoCache().cataloguePublic;
    if (cached && cached.expiresAt > Date.now()) {
      const idSet = new Set(unique);
      return cached.data.artworks.filter((a) => idSet.has(a.id));
    }
  }
  const out: ArtworkRecord[] = [];
  for (let i = 0; i < unique.length; i += 100) {
    const chunk = unique.slice(i, i + 100);
    const snaps = await db.getAll(...chunk.map((id) => db.collection('artworks').doc(id)));
    for (const s of snaps) {
      if (s.exists) {
        const art = s.data() as ArtworkRecord;
        if (art.status === 'live' || art.status === 'coming_soon') out.push(art);
      }
    }
  }
  return out;
}

export async function getAdminDashboardSummary(): Promise<{
  counts: AdminDashboardCounts;
  orders: OrderRecord[];
}> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    const enquiries = store.enquiries.filter(
      (e) => e.type === 'order_request' || e.type === 'consultation'
    );
    return {
      counts: {
        enquiriesTotal: enquiries.length,
        enquiriesNew: enquiries.filter((e) => e.status === 'new').length,
        enquiriesOrderRequest: enquiries.filter((e) => e.type === 'order_request').length,
        enquiriesConsultation: enquiries.filter((e) => e.type === 'consultation').length,
        workshopRegistrationsTotal: store.workshopRegistrations.length,
        workshopRegistrationsNew: store.workshopRegistrations.filter((w) => w.status === 'new')
          .length,
        contactMessagesTotal: store.contactMessages.length,
        contactMessagesNew: store.contactMessages.filter((c) => c.status === 'new').length,
        artworksTotal: store.artworks.length,
        artworksLive: store.artworks.filter((a) => a.status === 'live').length,
        artworksComingSoon: store.artworks.filter((a) => a.status === 'coming_soon').length,
        artworksDraft: store.artworks.filter((a) => a.status === 'draft').length,
        usersTotal: store.users.length,
        mediaAssetsTotal: store.mediaAssets.length,
      },
      orders: await listOrders(),
    };
  }

  // Aggregation count() queries cost 1 read per up to 1000 index entries instead of reading every full doc
  const [
    enqTotalSnap,
    enqNewSnap,
    enqOrderReqSnap,
    enqConsultSnap,
    wsTotalSnap,
    wsNewSnap,
    cmTotalSnap,
    cmNewSnap,
    artTotalSnap,
    artLiveSnap,
    artSoonSnap,
    artDraftSnap,
    usersTotalSnap,
    mediaTotalSnap,
    orders,
  ] = await Promise.all([
    db.collection('enquiries').count().get(),
    db.collection('enquiries').where('status', '==', 'new').count().get(),
    db.collection('enquiries').where('type', '==', 'order_request').count().get(),
    db.collection('enquiries').where('type', '==', 'consultation').count().get(),
    db.collection('workshopRegistrations').count().get(),
    db.collection('workshopRegistrations').where('status', '==', 'new').count().get(),
    db.collection('contactMessages').count().get(),
    db.collection('contactMessages').where('status', '==', 'new').count().get(),
    db.collection('artworks').count().get(),
    db.collection('artworks').where('status', '==', 'live').count().get(),
    db.collection('artworks').where('status', '==', 'coming_soon').count().get(),
    db.collection('artworks').where('status', '==', 'draft').count().get(),
    db.collection('users').count().get(),
    db.collection('mediaAssets').count().get(),
    listOrders(),
  ]);

  return {
    counts: {
      enquiriesTotal: enqTotalSnap.data().count,
      enquiriesNew: enqNewSnap.data().count,
      enquiriesOrderRequest: enqOrderReqSnap.data().count,
      enquiriesConsultation: enqConsultSnap.data().count,
      workshopRegistrationsTotal: wsTotalSnap.data().count,
      workshopRegistrationsNew: wsNewSnap.data().count,
      contactMessagesTotal: cmTotalSnap.data().count,
      contactMessagesNew: cmNewSnap.data().count,
      artworksTotal: artTotalSnap.data().count,
      artworksLive: artLiveSnap.data().count,
      artworksComingSoon: artSoonSnap.data().count,
      artworksDraft: artDraftSnap.data().count,
      usersTotal: usersTotalSnap.data().count,
      mediaAssetsTotal: mediaTotalSnap.data().count,
    },
    orders,
  };
}

export async function saveMediaAsset(asset: MediaAssetRecord): Promise<void> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.mediaAssets.unshift(asset);
    writeLocalStore(store);
    return;
  }
  await db.collection('mediaAssets').doc(asset.id).set(asset);
}

export async function listMediaAssets(): Promise<MediaAssetRecord[]> {
  const db = getAdminDb();
  if (!db) {
    return [...readLocalStore().mediaAssets].sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  }
  const snap = await db.collection('mediaAssets').orderBy('createdAt', 'desc').limit(100).get();
  return snap.docs.map((d) => d.data() as MediaAssetRecord);
}

export async function getMediaAssetById(id: string): Promise<MediaAssetRecord | null> {
  const db = getAdminDb();
  if (!db) {
    return readLocalStore().mediaAssets.find((a) => a.id === id) || null;
  }
  const doc = await db.collection('mediaAssets').doc(id).get();
  return doc.exists ? (doc.data() as MediaAssetRecord) : null;
}

export async function deleteMediaAsset(id: string): Promise<void> {
  const db = getAdminDb();
  if (!db) {
    const store = readLocalStore();
    store.mediaAssets = store.mediaAssets.filter((a) => a.id !== id);
    writeLocalStore(store);
    return;
  }
  await db.collection('mediaAssets').doc(id).delete();
}

export async function seedAllDataToFirestore(options?: {
  onlyMissing?: boolean;
}): Promise<{
  seeded: boolean;
  counts: Record<string, number>;
}> {
  const onlyMissing = options?.onlyMissing ?? true;
  const db = getAdminDb();
  if (!db) {
    if (onlyMissing && fs.existsSync(LOCAL_STORE_PATH)) {
      const existing = readLocalStore();
      return {
        seeded: true,
        counts: {
          groups: existing.groups.length,
          themes: existing.themes.length,
          artworks: existing.artworks.length,
          sizes: existing.sizes.length,
          journal: existing.journal.length,
          workshopEvents: existing.workshopEvents.length,
        },
      };
    }
    const fresh = createInitialStore();
    writeLocalStore(fresh);
    return {
      seeded: true,
      counts: {
        groups: fresh.groups.length,
        themes: fresh.themes.length,
        artworks: fresh.artworks.length,
        sizes: fresh.sizes.length,
        journal: fresh.journal.length,
        workshopEvents: fresh.workshopEvents.length,
      },
    };
  }

  // Canonical non-duplicated Firestore seed: variants live inside artworks, no duplicate subcollections.
  // When onlyMissing is true (default), existing edited documents in Firestore are NEVER overwritten.
  const [
    gSnap,
    tSnap,
    cSnap,
    subSnap,
    aSnap,
    sSnap,
    evSnap,
    citySnap,
    jSnap,
    wsCfgSnap,
  ] = onlyMissing
    ? await Promise.all([
        db.collection('groups').get(),
        db.collection('themes').get(),
        db.collection('customCategories').get(),
        db.collection('subtypes').get(),
        db.collection('artworks').get(),
        db.collection('sizes').get(),
        db.collection('workshopEvents').get(),
        db.collection('cities').get(),
        db.collection('journal').get(),
        db.collection('workshops').doc('config').get(),
      ])
    : [];

  const existingIds = (snap?: FirebaseFirestore.QuerySnapshot) =>
    new Set(snap ? snap.docs.map((d) => d.id) : []);

  const gIds = existingIds(gSnap);
  const tIds = existingIds(tSnap);
  const cIds = existingIds(cSnap);
  const subIds = existingIds(subSnap);
  const aIds = existingIds(aSnap);
  const sIds = existingIds(sSnap);
  const evIds = existingIds(evSnap);
  const cityIds = existingIds(citySnap);
  const jIds = existingIds(jSnap);

  const batch = db.batch();
  let writes = 0;

  for (const g of SEED_GROUPS) {
    if (!onlyMissing || !gIds.has(g.id)) {
      batch.set(db.collection('groups').doc(g.id), stripUndefinedDeep(g));
      writes++;
    }
  }
  for (const t of SEED_THEMES) {
    if (!onlyMissing || !tIds.has(t.id)) {
      batch.set(db.collection('themes').doc(t.id), stripUndefinedDeep(t));
      writes++;
    }
  }
  for (const c of SEED_CUSTOM_CATEGORIES) {
    if (!onlyMissing || !cIds.has(c.id)) {
      batch.set(db.collection('customCategories').doc(c.id), stripUndefinedDeep(c));
      writes++;
    }
  }
  for (const sub of SEED_SUBTYPES) {
    if (!onlyMissing || !subIds.has(sub.id)) {
      batch.set(db.collection('subtypes').doc(sub.id), stripUndefinedDeep(sub));
      writes++;
    }
  }
  for (const a of SEED_ARTWORKS) {
    if (!onlyMissing || !aIds.has(a.id)) {
      batch.set(db.collection('artworks').doc(a.id), stripUndefinedDeep(a));
      writes++;
    }
  }
  for (const s of SEED_SIZES) {
    if (!onlyMissing || !sIds.has(s.id)) {
      batch.set(db.collection('sizes').doc(s.id), stripUndefinedDeep(s));
      writes++;
    }
  }
  for (const ev of SEED_WORKSHOP_EVENTS) {
    if (!onlyMissing || !evIds.has(ev.id)) {
      batch.set(db.collection('workshopEvents').doc(ev.id), stripUndefinedDeep(ev));
      writes++;
    }
  }
  for (const city of SEED_CITIES) {
    if (!onlyMissing || !cityIds.has(city.id)) {
      batch.set(db.collection('cities').doc(city.id), stripUndefinedDeep(city));
      writes++;
    }
  }
  for (const post of SEED_JOURNAL) {
    if (!onlyMissing || !jIds.has(post.id)) {
      batch.set(db.collection('journal').doc(post.id), stripUndefinedDeep(post));
      writes++;
    }
  }
  if (!onlyMissing || !wsCfgSnap?.exists) {
    batch.set(db.collection('workshops').doc('config'), stripUndefinedDeep(SEED_WORKSHOP_CONFIG));
    writes++;
  }
  // Never seed siteSettings/home when Default Rule is ON (settings stay hardcoded with 0 DB reads/writes)

  const nowIso = new Date().toISOString();
  batch.set(
    db.collection('integrations').doc('seedState'),
    { seededAt: nowIso, subtypesSeededAt: nowIso },
    { merge: true }
  );
  writes++;

  if (writes > 0) {
    await batch.commit();
  }
  invalidateCatalogueCache();
  invalidateWorkshopsCache();
  invalidateJournalCache();

  return {
    seeded: true,
    counts: {
      groups: SEED_GROUPS.length,
      themes: SEED_THEMES.length,
      artworks: SEED_ARTWORKS.length,
      sizes: SEED_SIZES.length,
      journal: SEED_JOURNAL.length,
      workshopEvents: SEED_WORKSHOP_EVENTS.length,
    },
  };
}

// ============================================================================
// GOOGLE DRIVE PERSISTENT INTEGRATION CONFIG
// ============================================================================

export async function getSavedGoogleDriveConfig(
  bearerToken?: string
): Promise<GoogleDriveRuntimeConfig | null> {
  const db = getAdminDb();
  if (db) {
    const snap = await db.collection('integrations').doc('googleDrive').get();
    return snap.exists ? (snap.data() as GoogleDriveRuntimeConfig) : null;
  }

  const localCfg = readLocalStore().googleDriveConfig;
  if (localCfg) return localCfg;

  if (bearerToken && process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
    try {
      const pid = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
      const res = await fetch(
        `https://firestore.googleapis.com/v1/projects/${pid}/databases/(default)/documents/integrations/googleDrive`,
        {
          headers: { Authorization: `Bearer ${bearerToken}` },
          signal: AbortSignal.timeout(2500),
          cache: 'no-store',
        }
      );
      if (res.ok) {
        const json = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
        if (json.fields) {
          const out: Record<string, unknown> = {};
          for (const [k, v] of Object.entries(json.fields)) {
            out[k] = parseFirestoreRestValue(v);
          }
          if (out.mode === 'oauth' || out.mode === 'service_account') {
            const parsed = out as unknown as GoogleDriveRuntimeConfig;
            const store = readLocalStore();
            store.googleDriveConfig = parsed;
            writeLocalStore(store);
            return parsed;
          }
        }
      }
    } catch {
      // Fall through cleanly
    }
  }

  return null;
}

export async function saveSavedGoogleDriveConfig(
  config: GoogleDriveRuntimeConfig | null
): Promise<void> {
  const db = getAdminDb();
  if (db) {
    const ref = db.collection('integrations').doc('googleDrive');
    if (!config) {
      await ref.delete();
    } else {
      await ref.set(config);
    }
    return;
  }
  const store = readLocalStore();
  store.googleDriveConfig = config;
  writeLocalStore(store);
}
