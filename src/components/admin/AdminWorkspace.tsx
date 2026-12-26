'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  ExternalLink,
  Film,
  Inbox,
  Layers,
  LayoutDashboard,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  PackageCheck,
  Plus,
  RefreshCw,
  Rocket,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
  Upload,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { GoogleSignInButton } from '@/components/auth/GoogleSignInButton';
import { ThemeToggleButton } from '@/components/layout/ThemeProvider';
import { parseInstagramReel } from '@/lib/instagram';
import { resolveBrandLogo, resolveMediaUrl } from '@/lib/mediaUrl';
import { formatWorkshopDateRange } from '@/lib/workshopDates';
import { ShimmerBlock } from '@/components/ui/Shimmer';
import { AdminAnalytics } from './AdminAnalytics';
import { AdminJournalSection, type JournalSubTab } from './AdminJournalSection';
import {
  AdminCatalogueSection,
  type CataloguePartKey,
  type CatalogueSubTab,
} from './AdminCatalogueSection';
import { AdminBrandLogosSection } from './AdminBrandLogosSection';
import { AdminFormBuilderSection } from './AdminFormBuilderSection';
import { AdminGoogleDriveBar } from './AdminGoogleDriveBar';
import { AdminSettingsNotificationsSection } from './AdminSettingsNotificationsSection';
import { AdminWorkshopsSection, type WorkshopSubTab } from './AdminWorkshopsSection';
import { CloudMediaPickerModal } from './CloudMediaPickerModal';
import { ExportButtons } from './ExportButtons';
import {
  AdminUsersOutreachSection,
  buildWhatsAppHref,
} from './AdminUsersOutreachSection';
import { getStoredGoogleDriveToken } from '@/lib/firebase/client';
import {
  deleteDocDirectToFirestore,
  deleteOrderDirectToFirestore,
  fetchDocDirectFromFirestore,
  listAllContactMessagesFromFirestore,
  listAllEnquiriesFromFirestore,
  listAllOrdersFromFirestore,
  listAllUsersFromFirestore,
  listAllWorkshopRegistrationsFromFirestore,
  listCollectionDirectFromFirestore,
  listOrderPaymentsFromFirestore,
  saveDocDirectToFirestore,
  savePaymentDirectToFirestore,
  updateContactMessageDirectToFirestore,
  updateEnquiryDirectToFirestore,
  updateOrderDirectToFirestore,
  updateUserAdminDirectToFirestore,
  updateWorkshopRegistrationDirectToFirestore,
} from '@/lib/firebase/clientSync';
import { SEED_SITE_SETTINGS, SEED_WORKSHOP_CONFIG } from '@/data/seed';
import type {
  AdminDashboardCounts,
  ArtworkRecord,
  AuditEntry,
  CityRecord,
  ContactMessageRecord,
  ContactMessageStatus,
  CustomCategoryRecord,
  EnquiryRecord,
  EntityStatus,
  GroupRecord,
  InstagramReelItem,
  JournalPostRecord,
  MasterSize,
  MediaAssetRecord,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentPurpose,
  PaymentRecord,
  RuntimeFormTarget,
  SiteSettingsHome,
  SubtypeRecord,
  ThemeRecord,
  UserProfileRecord,
  VisualizerMediumItem,
  VisualizerMoodItem,
  WorkshopConfig,
  WorkshopEventRecord,
  WorkshopRegistrationRecord,
  WorkshopRegistrationStatus,
  WorkshopType,
} from '@/types/rca';

type AdminTab =
  | 'dashboard'
  | 'enquiries'
  | 'workshop_registrations'
  | 'contact_messages'
  | 'orders'
  | 'catalogue'
  | 'journal'
  | 'workshops'
  | 'form_builder'
  | 'users'
  | 'email_users'
  | 'hero_reels'
  | 'settings'
  | 'launch';

interface OrderWithExtras extends OrderRecord {
  payments: PaymentRecord[];
  audit: AuditEntry[];
}

interface OverviewPayload {
  actor: { email: string; role: 'owner' | 'editor' };
  integrations?: {
    firebaseAdmin: boolean;
    googleDrive: boolean;
    razorpay: boolean;
    mailer: boolean;
  };
  useDefaultSettingsRule?: boolean;
  useHardcodedAbout?: boolean;
  useHardcodedReels?: boolean;
  useHardcodedJournalCopy?: boolean;
  useHardcodedHero?: boolean;
  useHardcodedVisualizer?: boolean;
  useHardcodedCustomArtworks?: boolean;
  useHardcodedCatalogue?: boolean;
  counts?: AdminDashboardCounts;
  catalogue: {
    groups: GroupRecord[];
    themes: ThemeRecord[];
    artworks: ArtworkRecord[];
    sizes: MasterSize[];
    customCategories?: CustomCategoryRecord[];
    subtypes?: SubtypeRecord[];
  };
  workshops: {
    config: WorkshopConfig;
    cities?: CityRecord[];
    events: WorkshopEventRecord[];
  };
  workshopRegistrations?: WorkshopRegistrationRecord[];
  contactMessages?: ContactMessageRecord[];
  journal: JournalPostRecord[];
  siteSettings: SiteSettingsHome;
  enquiries: EnquiryRecord[];
  orders: OrderWithExtras[];
  users?: UserProfileRecord[];
  adminUsers?: UserProfileRecord[];
  mediaAssets?: MediaAssetRecord[];
}

type AdminSectionKey =
  | 'dashboard'
  | 'enquiries'
  | 'workshop-registrations'
  | 'contact-messages'
  | 'orders'
  | 'catalogue'
  | 'journal'
  | 'workshops'
  | 'users'
  | 'settings'
  | 'settings-admins'
  | 'media-assets';

type HeroReelsSubTab = 'about' | 'reels' | 'branding' | 'partners' | 'hero' | 'visualizer' | 'cloud_vault';

const TAB_REQUIRED_SECTIONS: Record<AdminTab, AdminSectionKey[]> = {
  dashboard: ['dashboard'],
  enquiries: ['enquiries'],
  workshop_registrations: ['workshop-registrations'],
  contact_messages: ['contact-messages'],
  orders: ['orders'],
  catalogue: [],
  journal: ['journal'],
  workshops: [],
  form_builder: ['settings'],
  users: ['users'],
  email_users: ['users'],
  hero_reels: ['settings'],
  settings: ['settings-admins'],
  launch: [],
};

function createEmptyOverviewPayload(actorEmail: string): OverviewPayload {
  return {
    actor: { email: actorEmail, role: 'owner' },
    useDefaultSettingsRule: true,
    useHardcodedAbout: true,
    useHardcodedReels: true,
    useHardcodedJournalCopy: true,
    useHardcodedHero: true,
    useHardcodedVisualizer: true,
    useHardcodedCustomArtworks: false,
    useHardcodedCatalogue: false,
    catalogue: {
      groups: [],
      themes: [],
      artworks: [],
      sizes: [],
      customCategories: [],
      subtypes: [],
    },
    workshops: {
      config: structuredClone(SEED_WORKSHOP_CONFIG),
      cities: [],
      events: [],
    },
    workshopRegistrations: [],
    contactMessages: [],
    journal: [],
    siteSettings: structuredClone(SEED_SITE_SETTINGS),
    enquiries: [],
    orders: [],
    users: [],
    adminUsers: [],
    mediaAssets: [],
  };
}

function computeTimeMatchSummary(
  submittedTxnTime: string | null | undefined,
  paymentCreatedAt: string
): { label: string; tone: 'good' | 'warn' | 'neutral' } {
  if (!submittedTxnTime) {
    return { label: 'No transaction timestamp submitted', tone: 'warn' };
  }
  const txnMs = new Date(submittedTxnTime).getTime();
  const createdMs = new Date(paymentCreatedAt).getTime();
  if (Number.isNaN(txnMs) || Number.isNaN(createdMs)) {
    return { label: `Reported @ ${submittedTxnTime}`, tone: 'neutral' };
  }
  const diffMins = Math.round((txnMs - createdMs) / 60000);
  if (diffMins < -120) {
    return {
      label: `Warning: Timestamp is ${Math.abs(Math.round(diffMins / 60))}h BEFORE order/request`,
      tone: 'warn',
    };
  }
  if (diffMins > 72 * 60) {
    return {
      label: `Check carefully: ${Math.round(diffMins / 60)}h gap after submission`,
      tone: 'warn',
    };
  }
  if (Math.abs(diffMins) <= 60) {
    return {
      label: `Time Match OK (${diffMins >= 0 ? `+${diffMins}` : diffMins} min vs request)`,
      tone: 'good',
    };
  }
  return {
    label: `Time Match OK (${Math.round(diffMins / 60)}h after request)`,
    tone: 'good',
  };
}

const STATUS_BADGE: Record<string, string> = {
  live: 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35',
  paid: 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35',
  delivered: 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35',
  confirmed: 'bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] border-[var(--rca-gold)]/45',
  replied: 'bg-emerald-500/12 text-[var(--rca-success)] border-emerald-500/35',
  contacted: 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/35',
  advance_paid: 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border-sky-500/35',
  manual_review: 'bg-amber-500/12 text-amber-600 border-amber-500/40',
  new: 'bg-amber-500/12 text-amber-600 border-amber-500/40',
  coming_soon: 'bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] border-[var(--rca-gold)]/45',
  draft: 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]',
  archived: 'bg-[var(--rca-surface-muted)] text-[var(--rca-ink-muted)] border-[var(--rca-border-strong)]',
  cancelled: 'bg-red-500/12 text-[var(--rca-danger)] border-red-500/35',
  failed: 'bg-red-500/12 text-[var(--rca-danger)] border-red-500/35',
};

interface AdminInitialBranding {
  brandName?: string;
  brandLogoUrl?: string | null;
  adminName?: string;
  adminTitle?: string;
  adminPhotoUrl?: string;
}

export function AdminWorkspace({
  initialBranding,
}: {
  initialBranding?: AdminInitialBranding;
} = {}) {
  const {
    user,
    isAdmin,
    loading,
    isConfigured,
    previewStaffEmail,
    enablePreviewStaff,
    getAuthHeaders,
    driveConnected,
    connectDriveWithGoogle,
  } = useAuth();
  const [connectingCloudOverview, setConnectingCloudOverview] = useState(false);
  const [cloudGateOpen, setCloudGateOpen] = useState(false);
  const [cloudGateReason, setCloudGateReason] = useState<string>('');
  const [cloudGateError, setCloudGateError] = useState<string | null>(null);
  const [cloudGateConnecting, setCloudGateConnecting] = useState(false);
  const autoCheckedCloudRef = useRef(false);
  const pendingUploadRef = useRef<{
    file: File;
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels';
    resolve: (result: { url: string; provider: string }) => void;
    reject: (err: Error) => void;
  } | null>(null);
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [formBuilderTarget, setFormBuilderTarget] = useState<RuntimeFormTarget>('workshop');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [data, setData] = useState<OverviewPayload | null>(null);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [liveBranding, setLiveBranding] = useState<AdminInitialBranding>(() => ({
    brandName: initialBranding?.brandName || 'Richa Chandrawanshi Arts',
    brandLogoUrl: initialBranding?.brandLogoUrl ?? null,
    adminName: initialBranding?.adminName || '',
    adminTitle: initialBranding?.adminTitle || '',
    adminPhotoUrl: initialBranding?.adminPhotoUrl || '',
  }));

  useEffect(() => {
    let active = true;
    fetchDocDirectFromFirestore<Partial<SiteSettingsHome>>('siteSettings', 'home')
      .then((doc) => {
        if (!active || !doc) return;
        setLiveBranding((prev) => ({
          brandName: doc.brandName?.trim() || prev.brandName,
          brandLogoUrl: '/images/rca-logo-light.png',
          adminName: doc.about?.adminName?.trim() || prev.adminName,
          adminTitle: doc.about?.adminTitle?.trim() || prev.adminTitle,
          adminPhotoUrl: doc.about?.adminPhotoUrl?.trim() || prev.adminPhotoUrl,
        }));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Order creation modal from catalogue enquiry OR workshop registration
  const [confirmingEnquiry, setConfirmingEnquiry] = useState<EnquiryRecord | null>(null);
  const [confirmingWorkshop, setConfirmingWorkshop] = useState<WorkshopRegistrationRecord | null>(null);
  const [wsFeeInr, setWsFeeInr] = useState(0);
  const [wsDiscountInr, setWsDiscountInr] = useState(0);
  const [wsOrderNotes, setWsOrderNotes] = useState('');
  const [unitPrices, setUnitPrices] = useState<number[]>([]);
  const [shippingInr, setShippingInr] = useState(0);
  const [discountInr, setDiscountInr] = useState(0);
  const [orderNotes, setOrderNotes] = useState('');

  // Unified immediate payment link generation inside Order / Workshop creation modals
  const [generateLinkNow, setGenerateLinkNow] = useState(true);
  const [inlinePayMethod, setInlinePayMethod] = useState<PaymentMethod>('both');
  const [inlinePayPurpose, setInlinePayPurpose] = useState<PaymentPurpose>('advance');
  const [inlinePayAmount, setInlinePayAmount] = useState(0);
  const [creatingOrderAndLink, setCreatingOrderAndLink] = useState(false);
  const [copiedPaymentUrl, setCopiedPaymentUrl] = useState(false);
  const [createdPaymentSummary, setCreatedPaymentSummary] = useState<{
    orderRef: string;
    customerName: string;
    customerEmail?: string;
    whatsappNumber?: string;
    amountInr: number;
    totalInr: number;
    portalUrl: string;
    paymentUrl: string;
    isSimulated?: boolean;
    emailSent: boolean;
    emailStatus: string;
  } | null>(null);

  // Catalogue Enquiries filter & search (no workshops/contact mixed in)
  const [enquiryFilter, setEnquiryFilter] = useState<
    'pending' | 'order_request' | 'consultation' | 'converted_to_order' | 'archived' | 'all'
  >('pending');
  const [enquiryQuery, setEnquiryQuery] = useState('');

  // Workshop Registrations filter & search (per-workshop + status)
  const [wsRegEventFilter, setWsRegEventFilter] = useState<string>('all');
  const [wsRegFilter, setWsRegFilter] = useState<'all' | WorkshopRegistrationStatus>('all');
  const [wsRegQuery, setWsRegQuery] = useState('');

  // Contact Messages filter & search
  const [contactFilter, setContactFilter] = useState<'all' | ContactMessageStatus>('all');
  const [contactQuery, setContactQuery] = useState('');

  // Orders filter & payment generation + transaction verification notes
  const [orderQuery, setOrderQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('active');
  const [verifyNotesMap, setVerifyNotesMap] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<
    | { kind: 'enquiry'; record: EnquiryRecord }
    | { kind: 'workshop_registration'; record: WorkshopRegistrationRecord }
    | { kind: 'order'; record: OrderWithExtras }
    | null
  >(null);
  const [deleteStep, setDeleteStep] = useState<1 | 2>(1);
  const [deleteAckChecked, setDeleteAckChecked] = useState(false);
  const [deleteRefInput, setDeleteRefInput] = useState('');
  const [deletingRecord, setDeletingRecord] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    tone?: 'default' | 'danger';
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [runningConfirmAction, setRunningConfirmAction] = useState(false);
  const [launchDrafts, setLaunchDrafts] = useState<
    Record<string, { launchAt: string; status: EntityStatus }>
  >({});
  const [autoSyncingRazorpay, setAutoSyncingRazorpay] = useState(false);
  const [payOrderTarget, setPayOrderTarget] = useState<OrderWithExtras | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('both');
  const [payPurpose, setPayPurpose] = useState<PaymentPurpose>('advance');
  const [payAmount, setPayAmount] = useState(0);

  // Runtime Reel builder state
  const [newReelUrl, setNewReelUrl] = useState('');
  const [newReelVideoUrl, setNewReelVideoUrl] = useState('');
  const [newReelTitle, setNewReelTitle] = useState('');
  const [newReelCaption, setNewReelCaption] = useState('');
  const [newReelThumb, setNewReelThumb] = useState('/images/gallery-lotus.svg');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [uploadingFileLabel, setUploadingFileLabel] = useState<string | null>(null);
  const [cloudPickerField, setCloudPickerField] = useState<
    | { kind: 'heroVideo' | 'heroPoster' | 'brandLogo' | 'artistPhoto' | 'reelVideo' | 'reelThumb' }
    | { kind: 'existingReelVideo' | 'existingReelThumb'; reelId: string }
    | { kind: 'visualizerItem'; index: number }
    | null
  >(null);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [heroReelsSubTab, setHeroReelsSubTab] = useState<HeroReelsSubTab>('about');
  const [catalogueSubTab, setCatalogueSubTab] = useState<CatalogueSubTab>('artworks');
  const [workshopsSubTab, setWorkshopsSubTab] = useState<WorkshopSubTab>('events');
  const [loadingSubTab, setLoadingSubTab] = useState(false);

  // Email Composer & Users selection
  const [emailAudience, setEmailAudience] = useState<'single' | 'all_users' | 'selected'>('single');
  const [singleEmailTarget, setSingleEmailTarget] = useState('');
  const [selectedUserEmails, setSelectedUserEmails] = useState<string[]>([]);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);

  const isAuthorizedStaff = isAdmin && (Boolean(user) || Boolean(previewStaffEmail));
  const loadedSectionsRef = useRef<Set<AdminSectionKey>>(new Set());
  const loadedCataloguePartsRef = useRef<Set<CataloguePartKey>>(new Set());
  const loadedWorkshopPartsRef = useRef<Set<WorkshopSubTab>>(new Set());
  const dataRef = useRef<OverviewPayload | null>(null);
  dataRef.current = data;

  const mergeClientFallbackForSection = useCallback(
    async (
      section: AdminSectionKey,
      incoming: Partial<OverviewPayload>,
      firebaseAdminConfigured: boolean
    ): Promise<Partial<OverviewPayload>> => {
      if (!user || firebaseAdminConfigured) return incoming;
      if (section === 'enquiries') {
        const fsEnquiries = await listAllEnquiriesFromFirestore();
        if (fsEnquiries && fsEnquiries.length > 0) {
          return { enquiries: fsEnquiries };
        }
      } else if (section === 'workshop-registrations') {
        const [fsWsRegs, fsWsEvents] = await Promise.all([
          listAllWorkshopRegistrationsFromFirestore(),
          listCollectionDirectFromFirestore<WorkshopEventRecord>('workshopEvents'),
        ]);
        return {
          ...(fsWsRegs && fsWsRegs.length > 0 ? { workshopRegistrations: fsWsRegs } : {}),
          ...(fsWsEvents
            ? {
                workshops: {
                  ...(incoming.workshops || dataRef.current?.workshops || {
                    config: structuredClone(SEED_WORKSHOP_CONFIG),
                    events: [],
                  }),
                  events: fsWsEvents.sort((a, b) => a.date.localeCompare(b.date)),
                },
              }
            : {}),
        };
      } else if (section === 'contact-messages') {
        const fsContacts = await listAllContactMessagesFromFirestore();
        if (fsContacts && fsContacts.length > 0) {
          return { contactMessages: fsContacts };
        }
      } else if (section === 'orders') {
        const fsOrders = await listAllOrdersFromFirestore();
        if (fsOrders && fsOrders.length > 0) {
          const withPays = await Promise.all(
            fsOrders.map(async (fo) => ({
              ...fo,
              payments: await listOrderPaymentsFromFirestore(fo.id),
              audit: [],
            }))
          );
          return { orders: withPays };
        }
      } else if (section === 'catalogue') {
        const [fsGroups, fsThemes, fsArtworks, fsCustomCats, fsSubtypes, fsSizes] =
          await Promise.all([
            listCollectionDirectFromFirestore<GroupRecord>('groups'),
            listCollectionDirectFromFirestore<ThemeRecord>('themes'),
            listCollectionDirectFromFirestore<ArtworkRecord>('artworks'),
            listCollectionDirectFromFirestore<CustomCategoryRecord>('customCategories'),
            listCollectionDirectFromFirestore<SubtypeRecord>('subtypes'),
            listCollectionDirectFromFirestore<MasterSize>('sizes'),
          ]);
        const baseCat = incoming.catalogue || dataRef.current?.catalogue;
        if (baseCat) {
          return {
            catalogue: {
              groups: fsGroups && fsGroups.length > 0 ? fsGroups.sort((a, b) => a.order - b.order) : baseCat.groups,
              themes: fsThemes && fsThemes.length > 0 ? fsThemes.sort((a, b) => a.order - b.order) : baseCat.themes,
              artworks: fsArtworks && fsArtworks.length > 0 ? fsArtworks.sort((a, b) => a.featuredOrder - b.featuredOrder) : baseCat.artworks,
              sizes: fsSizes && fsSizes.length > 0 ? fsSizes.sort((a, b) => a.slotIndex - b.slotIndex) : baseCat.sizes,
              customCategories: fsCustomCats && fsCustomCats.length > 0 ? fsCustomCats.sort((a, b) => a.order - b.order) : baseCat.customCategories,
              subtypes: fsSubtypes && fsSubtypes.length > 0 ? fsSubtypes.sort((a, b) => a.order - b.order) : baseCat.subtypes,
            },
          };
        }
      } else if (section === 'journal') {
        const fsJournal = await listCollectionDirectFromFirestore<JournalPostRecord>('journal');
        if (fsJournal && fsJournal.length > 0) {
          return { journal: fsJournal.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)) };
        }
      } else if (section === 'workshops') {
        const [fsWsConfig, fsWsEvents, fsCities] = await Promise.all([
          fetchDocDirectFromFirestore<WorkshopConfig>('workshops', 'config'),
          listCollectionDirectFromFirestore<WorkshopEventRecord>('workshopEvents'),
          listCollectionDirectFromFirestore<CityRecord>('cities'),
        ]);
        const baseWs = incoming.workshops || dataRef.current?.workshops;
        if (baseWs) {
          return {
            workshops: {
              config: fsWsConfig ? { ...baseWs.config, ...fsWsConfig } : baseWs.config,
              events: fsWsEvents && fsWsEvents.length > 0 ? fsWsEvents.sort((a, b) => a.date.localeCompare(b.date)) : baseWs.events,
              cities: fsCities && fsCities.length > 0 ? fsCities : baseWs.cities,
            },
          };
        }
      } else if (section === 'users') {
        const fsUsers = await listAllUsersFromFirestore();
        if (fsUsers && fsUsers.length > 0) {
          return { users: fsUsers };
        }
      } else if (section === 'settings' || section === 'settings-admins') {
        const fsSiteSettings = await fetchDocDirectFromFirestore<SiteSettingsHome>('siteSettings', 'home');
        if (fsSiteSettings) {
          return {
            ...incoming,
            useDefaultSettingsRule:
              typeof fsSiteSettings.useDefaultSettingsRule === 'boolean'
                ? fsSiteSettings.useDefaultSettingsRule
                : incoming.useDefaultSettingsRule,
            useHardcodedAbout:
              typeof fsSiteSettings.useHardcodedAbout === 'boolean'
                ? fsSiteSettings.useHardcodedAbout
                : incoming.useHardcodedAbout,
            useHardcodedReels:
              typeof fsSiteSettings.useHardcodedReels === 'boolean'
                ? fsSiteSettings.useHardcodedReels
                : incoming.useHardcodedReels,
            useHardcodedJournalCopy:
              typeof fsSiteSettings.useHardcodedJournalCopy === 'boolean'
                ? fsSiteSettings.useHardcodedJournalCopy
                : incoming.useHardcodedJournalCopy,
            useHardcodedHero:
              typeof fsSiteSettings.useHardcodedHero === 'boolean'
                ? fsSiteSettings.useHardcodedHero
                : incoming.useHardcodedHero,
            useHardcodedVisualizer:
              typeof fsSiteSettings.useHardcodedVisualizer === 'boolean'
                ? fsSiteSettings.useHardcodedVisualizer
                : incoming.useHardcodedVisualizer,
            useHardcodedCustomArtworks:
              typeof fsSiteSettings.useHardcodedCustomArtworks === 'boolean'
                ? fsSiteSettings.useHardcodedCustomArtworks
                : incoming.useHardcodedCustomArtworks,
            useHardcodedCatalogue:
              typeof fsSiteSettings.useHardcodedCatalogue === 'boolean'
                ? fsSiteSettings.useHardcodedCatalogue
                : incoming.useHardcodedCatalogue,
            siteSettings: { ...(incoming.siteSettings || SEED_SITE_SETTINGS), ...fsSiteSettings },
          };
        }
      } else if (section === 'media-assets') {
        const fsMediaAssets = await listCollectionDirectFromFirestore<MediaAssetRecord>('mediaAssets');
        if (fsMediaAssets && fsMediaAssets.length > 0) {
          return {
            ...incoming,
            mediaAssets: fsMediaAssets.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          };
        }
      }
      return incoming;
    },
    [user]
  );

  const loadSections = useCallback(
    async (sections: AdminSectionKey[], force = false) => {
      const toFetch = force
        ? sections
        : sections.filter((s) => {
            if (s === 'settings' && loadedSectionsRef.current.has('settings-admins')) {
              return false;
            }
            return !loadedSectionsRef.current.has(s);
          });
      if (toFetch.length === 0) return;

      setFetching(true);
      setError(null);
      try {
        const headers = await getAuthHeaders();
        const results = await Promise.all(
          toFetch.map(async (sec) => {
            const endpoint =
              sec === 'settings-admins'
                ? '/api/admin/settings?includeAdmins=1'
                : `/api/admin/${sec}`;
            const res = await fetch(endpoint, { headers, cache: 'no-store' });
            if (!res.ok) {
              const j = (await res.json().catch(() => ({}))) as { error?: string };
              throw new Error(j.error || `Unable to load ${sec}`);
            }
            const json = (await res.json()) as Partial<OverviewPayload> & {
              googleDrive?: boolean;
              workshopEvents?: WorkshopEventRecord[];
            };
            const fbConfigured = Boolean(
              json.integrations?.firebaseAdmin ?? dataRef.current?.integrations?.firebaseAdmin
            );
            const merged = await mergeClientFallbackForSection(sec, json, fbConfigured);
            return { sec, payload: merged, raw: json };
          })
        );

        setData((prev) => {
          let next: OverviewPayload = prev
            ? { ...prev }
            : createEmptyOverviewPayload(previewStaffEmail || user?.email || '');
          for (const { sec, payload, raw } of results) {
            loadedSectionsRef.current.add(sec);
            if (sec === 'settings-admins') {
              loadedSectionsRef.current.add('settings');
            }
            if (payload.actor) next.actor = payload.actor;
            if (payload.integrations) next.integrations = payload.integrations;
            if (typeof payload.useDefaultSettingsRule === 'boolean') {
              next.useDefaultSettingsRule = payload.useDefaultSettingsRule;
            }
            if (typeof payload.useHardcodedAbout === 'boolean') {
              next.useHardcodedAbout = payload.useHardcodedAbout;
            }
            if (typeof payload.useHardcodedReels === 'boolean') {
              next.useHardcodedReels = payload.useHardcodedReels;
            }
            if (typeof payload.useHardcodedJournalCopy === 'boolean') {
              next.useHardcodedJournalCopy = payload.useHardcodedJournalCopy;
            }
            if (typeof payload.useHardcodedHero === 'boolean') {
              next.useHardcodedHero = payload.useHardcodedHero;
            }
            if (typeof payload.useHardcodedVisualizer === 'boolean') {
              next.useHardcodedVisualizer = payload.useHardcodedVisualizer;
            }
            if (typeof payload.useHardcodedCustomArtworks === 'boolean') {
              next.useHardcodedCustomArtworks = payload.useHardcodedCustomArtworks;
            }
            if (typeof payload.useHardcodedCatalogue === 'boolean') {
              next.useHardcodedCatalogue = payload.useHardcodedCatalogue;
            }
            if (payload.counts) next.counts = payload.counts;
            if (payload.catalogue) {
              next.catalogue = {
                ...next.catalogue,
                ...payload.catalogue,
              };
            }
            if (payload.workshops) {
              next.workshops = {
                ...next.workshops,
                ...payload.workshops,
                config: payload.workshops.config ?? next.workshops.config ?? structuredClone(SEED_WORKSHOP_CONFIG),
                events: payload.workshops.events ?? next.workshops.events ?? [],
                cities: payload.workshops.cities ?? next.workshops.cities ?? [],
              };
            }
            if (payload.workshopRegistrations) {
              next.workshopRegistrations = payload.workshopRegistrations;
            }
            if (payload.contactMessages) next.contactMessages = payload.contactMessages;
            if (payload.journal) next.journal = payload.journal;
            if (payload.siteSettings) next.siteSettings = payload.siteSettings;
            if (payload.enquiries) next.enquiries = payload.enquiries;
            if (payload.orders) next.orders = payload.orders;
            if (payload.users) next.users = payload.users;
            if (payload.adminUsers) next.adminUsers = payload.adminUsers;
            if (payload.mediaAssets) next.mediaAssets = payload.mediaAssets;
            if (typeof raw.googleDrive === 'boolean' && next.integrations) {
              next.integrations = { ...next.integrations, googleDrive: raw.googleDrive };
            }
          }
          return next;
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Network error loading admin dashboard.');
      } finally {
        setFetching(false);
      }
    },
    [getAuthHeaders, mergeClientFallbackForSection, previewStaffEmail, user?.email]
  );

  const loadCatalogueParts = useCallback(
    async (parts: CataloguePartKey[], force = false) => {
      const toFetch = force
        ? parts
        : parts.filter((p) => !loadedCataloguePartsRef.current.has(p));
      if (toFetch.length === 0) return;

      setLoadingSubTab(true);
      setError(null);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/admin/catalogue?parts=${toFetch.join(',')}`, {
          headers,
          cache: 'no-store',
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || 'Unable to load catalogue section');
        }
        const json = (await res.json()) as { catalogue?: Partial<OverviewPayload['catalogue']> };
        const partial = json.catalogue || {};

        const fbConfigured = Boolean(dataRef.current?.integrations?.firebaseAdmin);
        if (user && !fbConfigured) {
          const collectionMap: Record<CataloguePartKey, string> = {
            artworks: 'artworks',
            groups: 'groups',
            themes: 'themes',
            subtypes: 'subtypes',
            custom_categories: 'customCategories',
            sizes: 'sizes',
          };
          const fieldMap: Record<CataloguePartKey, keyof OverviewPayload['catalogue']> = {
            artworks: 'artworks',
            groups: 'groups',
            themes: 'themes',
            subtypes: 'subtypes',
            custom_categories: 'customCategories',
            sizes: 'sizes',
          };
          await Promise.all(
            toFetch.map(async (p) => {
              const items = await listCollectionDirectFromFirestore<Record<string, unknown>>(
                collectionMap[p]
              );
              if (items && items.length > 0) {
                (partial as Record<string, unknown>)[fieldMap[p]] = items;
              }
            })
          );
        }

        for (const p of toFetch) loadedCataloguePartsRef.current.add(p);
        setData((prev) => {
          const next: OverviewPayload = prev
            ? { ...prev }
            : createEmptyOverviewPayload(previewStaffEmail || user?.email || '');
          next.catalogue = {
            ...next.catalogue,
            ...(partial.groups ? { groups: partial.groups } : {}),
            ...(partial.themes ? { themes: partial.themes } : {}),
            ...(partial.artworks ? { artworks: partial.artworks } : {}),
            ...(partial.sizes ? { sizes: partial.sizes } : {}),
            ...(partial.customCategories ? { customCategories: partial.customCategories } : {}),
            ...(partial.subtypes ? { subtypes: partial.subtypes } : {}),
          };
          return next;
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to load catalogue section.');
      } finally {
        setLoadingSubTab(false);
      }
    },
    [getAuthHeaders, previewStaffEmail, user]
  );

  const loadWorkshopParts = useCallback(
    async (parts: WorkshopSubTab[], force = false) => {
      const toFetch = force
        ? parts
        : parts.filter((p) => !loadedWorkshopPartsRef.current.has(p));
      if (toFetch.length === 0) return;

      setLoadingSubTab(true);
      setError(null);
      try {
        const headers = await getAuthHeaders();
        const res = await fetch(`/api/admin/workshops?parts=${toFetch.join(',')}`, {
          headers,
          cache: 'no-store',
        });
        if (!res.ok) {
          const j = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(j.error || 'Unable to load workshops section');
        }
        const json = (await res.json()) as { workshops?: Partial<OverviewPayload['workshops']> };
        const partial = json.workshops || {};

        const fbConfigured = Boolean(dataRef.current?.integrations?.firebaseAdmin);
        if (user && !fbConfigured) {
          if (toFetch.includes('config')) {
            const fsCfg = await fetchDocDirectFromFirestore<WorkshopConfig>('workshops', 'config');
            if (fsCfg) partial.config = { ...(partial.config || SEED_WORKSHOP_CONFIG), ...fsCfg };
          }
          if (toFetch.includes('events')) {
            const fsEvs = await listCollectionDirectFromFirestore<WorkshopEventRecord>('workshopEvents');
            if (fsEvs && fsEvs.length > 0) {
              partial.events = fsEvs.sort((a, b) => a.date.localeCompare(b.date));
            }
          }
          if (toFetch.includes('cities')) {
            const fsCities = await listCollectionDirectFromFirestore<CityRecord>('cities');
            if (fsCities && fsCities.length > 0) partial.cities = fsCities;
          }
        }

        for (const p of toFetch) loadedWorkshopPartsRef.current.add(p);
        setData((prev) => {
          const next: OverviewPayload = prev
            ? { ...prev }
            : createEmptyOverviewPayload(previewStaffEmail || user?.email || '');
          next.workshops = {
            ...next.workshops,
            ...(partial.config ? { config: partial.config } : {}),
            ...(partial.cities ? { cities: partial.cities } : {}),
            ...(partial.events ? { events: partial.events } : {}),
          };
          return next;
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to load workshops section.');
      } finally {
        setLoadingSubTab(false);
      }
    },
    [getAuthHeaders, previewStaffEmail, user]
  );

  const cataloguePartsForSubTab = useCallback((sub: CatalogueSubTab): CataloguePartKey[] => {
    if (sub === 'artworks') return ['artworks', 'themes'];
    if (sub === 'groups') return ['groups'];
    if (sub === 'themes') return ['themes', 'groups'];
    if (sub === 'subtypes') return ['subtypes', 'groups', 'themes'];
    if (sub === 'custom_categories') return ['custom_categories', 'groups'];
    return ['sizes'];
  }, []);

  const refreshActiveTab = useCallback(async () => {
    if (tab === 'catalogue') {
      await loadCatalogueParts(cataloguePartsForSubTab(catalogueSubTab), true);
      return;
    }
    if (tab === 'launch') {
      await loadCatalogueParts(['themes'], true);
      return;
    }
    if (tab === 'workshops') {
      const parts: WorkshopSubTab[] =
        workshopsSubTab === 'events' ? ['events', 'cities'] : [workshopsSubTab];
      await loadWorkshopParts(parts, true);
      return;
    }
    if (tab === 'hero_reels' && heroReelsSubTab === 'cloud_vault') {
      await loadSections(['settings', 'media-assets'], true);
      return;
    }
    const sections = TAB_REQUIRED_SECTIONS[tab] || ['dashboard'];
    await loadSections(sections, true);
  }, [
    cataloguePartsForSubTab,
    catalogueSubTab,
    heroReelsSubTab,
    loadCatalogueParts,
    loadSections,
    loadWorkshopParts,
    tab,
    workshopsSubTab,
  ]);

  // Load ONLY the sections/sub-features required by the currently active tab (lazy on-demand loading!)
  useEffect(() => {
    if (!isAuthorizedStaff) return;
    if (tab === 'catalogue') {
      void loadCatalogueParts(cataloguePartsForSubTab(catalogueSubTab), false);
      void loadSections(['settings'], false);
      return;
    }
    if (tab === 'launch') {
      void loadCatalogueParts(['themes'], false);
      return;
    }
    if (tab === 'workshops') {
      const parts: WorkshopSubTab[] =
        workshopsSubTab === 'events' ? ['events', 'cities'] : [workshopsSubTab];
      void loadWorkshopParts(parts, false);
      return;
    }
    const sections = TAB_REQUIRED_SECTIONS[tab] || ['dashboard'];
    void loadSections(sections, false);
  }, [
    isAuthorizedStaff,
    tab,
    catalogueSubTab,
    workshopsSubTab,
    cataloguePartsForSubTab,
    loadCatalogueParts,
    loadWorkshopParts,
    loadSections,
  ]);

  // Automatically verify Cloud (Google Drive) connection as soon as Admin Dashboard opens.
  // If not connected, immediately prompt the admin to connect before uploading any media.
  useEffect(() => {
    if (!isAuthorizedStaff || !data || autoCheckedCloudRef.current) return;
    autoCheckedCloudRef.current = true;

    const localReady =
      Boolean(data.integrations?.googleDrive) ||
      driveConnected ||
      Boolean(getStoredGoogleDriveToken());
    if (localReady) return;

    let cancelled = false;
    (async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/admin/google-drive', {
          method: 'GET',
          headers,
          cache: 'no-store',
        });
        if (cancelled) return;
        if (res.ok) {
          const json = (await res.json()) as { status?: { configured?: boolean } };
          if (json.status?.configured) {
            setData((prev) =>
              prev
                ? {
                    ...prev,
                    integrations: {
                      firebaseAdmin: Boolean(prev.integrations?.firebaseAdmin),
                      razorpay: Boolean(prev.integrations?.razorpay),
                      mailer: Boolean(prev.integrations?.mailer),
                      googleDrive: true,
                    },
                  }
                : prev
            );
            return;
          }
        }
      } catch {
        // Fall through to show Connect Cloud modal
      }
      if (!cancelled) {
        setCloudGateError(null);
        setCloudGateReason(
          'Connect your Google Drive Cloud Storage first so all images, videos, and reels upload smoothly without errors.'
        );
        setCloudGateOpen(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthorizedStaff, data, driveConnected, getAuthHeaders]);

  // Lazy-load media-assets ONLY when Cloud Media Vault sub-tab or CloudMediaPickerModal opens
  useEffect(() => {
    if (!isAuthorizedStaff) return;
    if (cloudPickerField !== null || (tab === 'hero_reels' && heroReelsSubTab === 'cloud_vault')) {
      void loadSections(['media-assets'], false);
    }
  }, [cloudPickerField, tab, heroReelsSubTab, isAuthorizedStaff, loadSections]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const postAdmin = async (
    resource: string,
    payload: unknown,
    method: 'POST' | 'PATCH' | 'DELETE' = 'POST'
  ) => {
    setError(null);
    const headers = await getAuthHeaders();
    const res = await fetch(`/api/admin/${resource}`, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string; order?: OrderRecord };
    if (!res.ok) {
      const msg = json.error || 'Action failed';
      setError(msg);
      throw new Error(msg);
    }

    if (user && !data?.integrations?.firebaseAdmin && method === 'DELETE') {
      const body = payload as Record<string, unknown>;
      const targetId = String(body.id || '');
      if (resource === 'catalogue' && targetId) {
        const collectionByKind: Record<string, string> = {
          artwork: 'artworks',
          theme: 'themes',
          group: 'groups',
          custom_category: 'customCategories',
          subtype: 'subtypes',
        };
        const col = collectionByKind[String(body.kind || '')];
        if (col) await deleteDocDirectToFirestore(col, targetId);
      } else if (resource === 'workshops' && targetId) {
        await deleteDocDirectToFirestore(
          body.kind === 'city' ? 'cities' : 'workshopEvents',
          targetId
        );
      } else if (resource === 'journal' && targetId) {
        await deleteDocDirectToFirestore('journal', targetId);
      } else if (resource === 'contact-messages' && targetId) {
        await deleteDocDirectToFirestore('contactMessages', targetId);
      } else if (resource === 'enquiries' && targetId) {
        await deleteDocDirectToFirestore('enquiries', targetId);
      } else if (resource === 'workshop-registrations' && targetId) {
        await deleteDocDirectToFirestore('workshopRegistrations', targetId);
      } else if (resource === 'orders' && targetId) {
        await deleteOrderDirectToFirestore(targetId);
      }
    }

    if (user && !data?.integrations?.firebaseAdmin && method !== 'DELETE') {
      const body = payload as Record<string, unknown>;
      if (resource === 'settings') {
        if (body.mode === 'toggles' && body.toggles && typeof body.toggles === 'object') {
          await saveDocDirectToFirestore(
            'siteSettings',
            'home',
            body.toggles as Record<string, unknown>,
            true
          );
        } else if (body.mode === 'section' && body.patch && typeof body.patch === 'object') {
          await saveDocDirectToFirestore(
            'siteSettings',
            'home',
            body.patch as Record<string, unknown>,
            true
          );
        } else if (body.data) {
          if (body.useDefaultSettingsRule === true && body.preserveToggles !== true) {
            await saveDocDirectToFirestore(
              'siteSettings',
              'home',
              { useDefaultSettingsRule: true },
              true
            );
          } else {
            await saveDocDirectToFirestore(
              'siteSettings',
              'home',
              body.data as Record<string, unknown>,
              true
            );
          }
        }
      } else if (resource === 'catalogue' && body.kind === 'artwork' && body.data) {
        const art = body.data as ArtworkRecord;
        await saveDocDirectToFirestore('artworks', art.id, art as unknown as Record<string, unknown>);
      } else if (resource === 'catalogue' && body.kind === 'theme' && body.data) {
        const th = body.data as ThemeRecord;
        await saveDocDirectToFirestore('themes', th.id, th as unknown as Record<string, unknown>);
      } else if (resource === 'catalogue' && body.kind === 'group' && body.data) {
        const grp = body.data as GroupRecord;
        await saveDocDirectToFirestore('groups', grp.id, grp as unknown as Record<string, unknown>);
      } else if (resource === 'catalogue' && body.kind === 'custom_category' && body.data) {
        const cat = body.data as CustomCategoryRecord;
        await saveDocDirectToFirestore('customCategories', cat.id, cat as unknown as Record<string, unknown>);
      } else if (resource === 'catalogue' && body.kind === 'subtype' && body.data) {
        const sub = body.data as SubtypeRecord;
        await saveDocDirectToFirestore('subtypes', sub.id, sub as unknown as Record<string, unknown>);
      } else if (resource === 'catalogue' && body.kind === 'sizes' && Array.isArray(body.data)) {
        for (const sz of body.data as MasterSize[]) {
          await saveDocDirectToFirestore('sizes', sz.id, sz as unknown as Record<string, unknown>);
        }
      } else if (resource === 'journal') {
        const post = (body.data ?? body) as JournalPostRecord;
        if (post?.id) {
          await saveDocDirectToFirestore('journal', post.id, post as unknown as Record<string, unknown>);
        }
      } else if (resource === 'workshops' && body.kind === 'event' && body.data) {
        const ev = body.data as WorkshopEventRecord;
        await saveDocDirectToFirestore('workshopEvents', ev.id, ev as unknown as Record<string, unknown>);
      } else if (resource === 'workshops' && body.kind === 'config' && body.data) {
        await saveDocDirectToFirestore('workshops', 'config', body.data as Record<string, unknown>);
      } else if (resource === 'workshops' && body.kind === 'city' && body.data) {
        const city = body.data as CityRecord;
        await saveDocDirectToFirestore('cities', city.id, city as unknown as Record<string, unknown>);
      } else if (resource === 'enquiries' && body.id && body.status) {
        await updateEnquiryDirectToFirestore(String(body.id), {
          status: body.status as EnquiryRecord['status'],
        });
      } else if (resource === 'workshop-registrations' && body.id && body.status) {
        await updateWorkshopRegistrationDirectToFirestore(String(body.id), {
          status: body.status as WorkshopRegistrationStatus,
        });
      } else if (resource === 'contact-messages' && body.id && body.status) {
        await updateContactMessageDirectToFirestore(
          String(body.id),
          body.status as ContactMessageStatus
        );
      } else if (resource === 'orders' && json.order) {
        await saveDocDirectToFirestore(
          'orders',
          json.order.id,
          json.order as unknown as Record<string, unknown>
        );
        if (json.order.enquiryId) {
          await updateEnquiryDirectToFirestore(json.order.enquiryId, {
            status: 'converted_to_order',
            linkedOrderRef: json.order.orderRef,
          });
        }
        if (json.order.workshopRegistrationId) {
          await updateWorkshopRegistrationDirectToFirestore(json.order.workshopRegistrationId, {
            status: 'confirmed',
            linkedOrderRef: json.order.orderRef,
          });
        }
      } else if (resource === 'payments-approve') {
        const resultPayload = (json as { result?: { order?: OrderRecord; payment?: PaymentRecord } }).result;
        if (resultPayload?.order && resultPayload?.payment) {
          await updateOrderDirectToFirestore(resultPayload.order.id, resultPayload.order);
          await savePaymentDirectToFirestore(resultPayload.order.id, resultPayload.payment);
        }
      } else if (resource === 'roles' && body.uid) {
        await updateUserAdminDirectToFirestore(String(body.uid), Boolean(body.isAdmin));
      } else if (resource === 'seed' && data) {
        for (const g of data.catalogue.groups) await saveDocDirectToFirestore('groups', g.id, g as unknown as Record<string, unknown>);
        for (const t of data.catalogue.themes) await saveDocDirectToFirestore('themes', t.id, t as unknown as Record<string, unknown>);
        for (const s of data.catalogue.subtypes || []) await saveDocDirectToFirestore('subtypes', s.id, s as unknown as Record<string, unknown>);
        for (const a of data.catalogue.artworks) await saveDocDirectToFirestore('artworks', a.id, a as unknown as Record<string, unknown>);
        await saveDocDirectToFirestore('integrations', 'seedState', { seededAt: new Date().toISOString() }, true);
      }
    }

    // Refresh ONLY the affected section or sub-part (never reload all 18 collections!)
    if (resource === 'catalogue') {
      const kindToPart: Record<string, CataloguePartKey> = {
        artwork: 'artworks',
        theme: 'themes',
        group: 'groups',
        custom_category: 'custom_categories',
        subtype: 'subtypes',
        sizes: 'sizes',
      };
      const part = kindToPart[String((payload as { kind?: string }).kind || '')];
      if (part) {
        await loadCatalogueParts([part], true);
      }
      return json;
    }
    if (resource === 'workshops') {
      const kindToPart: Record<string, WorkshopSubTab> = {
        event: 'events',
        city: 'cities',
        config: 'config',
      };
      const part = kindToPart[String((payload as { kind?: string }).kind || '')] || 'events';
      await loadWorkshopParts([part], true);
      return json;
    }
    const sectionByResource: Record<string, AdminSectionKey[]> = {
      orders: ['orders'],
      'payments-approve': ['orders'],
      'payments-reject': ['orders'],
      enquiries: ['enquiries'],
      'workshop-registrations': ['workshop-registrations'],
      'contact-messages': ['contact-messages'],
      journal: ['journal'],
      roles: ['users'],
      seed: ['catalogue'],
    };
    const toRefresh = sectionByResource[resource];
    if (toRefresh) {
      await loadSections(toRefresh, true);
    }
    return json;
  };

  const filteredEnquiries = useMemo(() => {
    if (!data) return [];
    const q = enquiryQuery.trim().toLowerCase();
    return data.enquiries.filter((e) => {
      if (enquiryFilter === 'pending') {
        if (e.status !== 'new' && e.status !== 'in_review') return false;
      } else if (enquiryFilter === 'converted_to_order' || enquiryFilter === 'archived') {
        if (e.status !== enquiryFilter) return false;
      } else if (enquiryFilter === 'order_request' || enquiryFilter === 'consultation') {
        if (e.type !== enquiryFilter) return false;
      }
      if (q) {
        const hay = `${e.customerName} ${e.email || ''} ${e.whatsappNumber} ${e.instagramId} ${e.city} ${e.pincode} ${e.items
          .map((i) => i.artworkName)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, enquiryFilter, enquiryQuery]);

  const filteredWsRegs = useMemo(() => {
    const list = data?.workshopRegistrations || [];
    const q = wsRegQuery.trim().toLowerCase();
    return list.filter((r) => {
      if (wsRegEventFilter !== 'all') {
        const key = r.eventId || r.eventTitle;
        if (key !== wsRegEventFilter && r.eventTitle !== wsRegEventFilter) return false;
      }
      if (wsRegFilter !== 'all' && r.status !== wsRegFilter) return false;
      if (q) {
        const extras = r.customAnswers ? Object.values(r.customAnswers).join(' ') : '';
        const hay = `${r.customerName} ${r.email} ${r.whatsappNumber} ${r.eventTitle} ${r.city} ${r.location || ''} ${r.workshopType} ${extras}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.workshopRegistrations, wsRegEventFilter, wsRegFilter, wsRegQuery]);

  const wsWorkshopGroups = useMemo(() => {
    const regs = data?.workshopRegistrations || [];
    const events = data?.workshops.events || [];
    const map = new Map<
      string,
      {
        key: string;
        title: string;
        date: string;
        city: string;
        type: string;
        total: number;
        newCount: number;
        confirmedCount: number;
      }
    >();
    for (const ev of events) {
      map.set(ev.id, {
        key: ev.id,
        title: ev.title,
        date: formatWorkshopDateRange(ev.startDate || ev.date, ev.endDate),
        city: ev.city,
        type: ev.type,
        total: 0,
        newCount: 0,
        confirmedCount: 0,
      });
    }
    for (const r of regs) {
      const key = r.eventId || r.eventTitle;
      const existing = map.get(key) || {
        key,
        title: r.eventTitle,
        date: r.eventDate || 'TBD',
        city: r.city || 'N/A',
        type: r.workshopType,
        total: 0,
        newCount: 0,
        confirmedCount: 0,
      };
      existing.total += 1;
      if (r.status === 'new') existing.newCount += 1;
      if (r.status === 'confirmed') existing.confirmedCount += 1;
      map.set(key, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [data?.workshopRegistrations, data?.workshops.events]);

  const allUtrCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of data?.orders || []) {
      for (const p of o.payments || []) {
        if (p.utrNumber) {
          const clean = p.utrNumber.trim().toUpperCase();
          counts.set(clean, (counts.get(clean) || 0) + 1);
        }
      }
    }
    return counts;
  }, [data?.orders]);

  // Auto-sync any pending Razorpay links/QRs when admin opens Orders & Payments
  useEffect(() => {
    if (tab !== 'orders' || !data || autoSyncingRazorpay) return;
    const pendingRzp: { order: OrderWithExtras; payment: PaymentRecord }[] = [];
    for (const ord of data.orders) {
      for (const p of ord.payments) {
        if ((p.method === 'razorpay_link' || p.method === 'razorpay_qr') && p.status === 'pending') {
          pendingRzp.push({ order: ord, payment: p });
        }
      }
    }
    if (pendingRzp.length === 0) return;

    let cancelled = false;
    (async () => {
      setAutoSyncingRazorpay(true);
      try {
        const headers = await getAuthHeaders();
        let anyVerified = false;
        for (const item of pendingRzp.slice(0, 8)) {
          const res = await fetch('/api/payments/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...headers },
            body: JSON.stringify({
              orderId: item.order.id,
              paymentId: item.payment.id,
              orderSnapshot: item.order,
            }),
          });
          if (res.ok) {
            const j = (await res.json()) as { verified?: boolean };
            if (j.verified) anyVerified = true;
          }
        }
        if (anyVerified && !cancelled) {
          await loadSections(['orders'], true);
          setToast('Razorpay payments automatically verified and updated.');
        }
      } catch {
        // Ignore non-fatal sync error
      } finally {
        if (!cancelled) setAutoSyncingRazorpay(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, data?.orders.length]);

  const filteredContacts = useMemo(() => {
    const list = data?.contactMessages || [];
    const q = contactQuery.trim().toLowerCase();
    return list.filter((c) => {
      if (contactFilter !== 'all' && c.status !== contactFilter) return false;
      if (q) {
        const hay = `${c.customerName} ${c.email} ${c.whatsappNumber} ${c.subject} ${c.message}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.contactMessages, contactFilter, contactQuery]);

  const filteredOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter((o) => {
      if (orderStatusFilter === 'active') {
        if (o.status === 'delivered' || o.status === 'cancelled' || o.status === 'refunded') return false;
      } else if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) {
        return false;
      }
      if (orderQuery.trim()) {
        const q = orderQuery.trim().toLowerCase();
        return (
          o.orderRef.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          (o.customerEmail || '').toLowerCase().includes(q) ||
          o.whatsappNumber.includes(q)
        );
      }
      return true;
    });
  }, [data, orderQuery, orderStatusFilter]);

  if (loading) {
    return (
      <div className="py-28 text-center text-sm text-[var(--rca-ink-muted)]">
        Verifying admin access...
      </div>
    );
  }

  if (!isAuthorizedStaff) {
    const loginBrandLogo = resolveBrandLogo('/images/rca-logo-light.png');
    const loginBrandName = liveBranding.brandName || 'Richa Chandrawanshi Arts';
    return (
      <div
        translate="no"
        className="notranslate py-20 bg-[var(--rca-canvas-warm)] text-[var(--rca-ink)] min-h-screen flex items-center"
      >
        <div className="rca-container max-w-lg rounded-2xl border border-[var(--rca-border-strong)] bg-[var(--rca-card)] p-8 sm:p-10 space-y-6 shadow-2xl">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3">
              <Link href="/" aria-label={loginBrandName} className="inline-block">
                {loginBrandLogo.isCustom ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={`login-custom-${loginBrandLogo.lightSrc}`}
                    src={loginBrandLogo.lightSrc}
                    alt={loginBrandName}
                    className="h-14 w-auto max-w-[220px] object-contain"
                  />
                ) : (
                  <span className="inline-block">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={`login-light-${loginBrandLogo.lightSrc}`}
                      src={loginBrandLogo.lightSrc}
                      alt={loginBrandName}
                      width={800}
                      height={439}
                      className="rca-logo-for-light h-14 w-auto object-contain"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      key={`login-dark-${loginBrandLogo.darkSrc}`}
                      src={loginBrandLogo.darkSrc}
                      alt={loginBrandName}
                      width={800}
                      height={439}
                      className="rca-logo-for-dark h-14 w-auto object-contain"
                    />
                  </span>
                )}
              </Link>
              <p className="font-ui text-xs uppercase tracking-[0.24em] text-[var(--rca-gold-text)]">
                Admin Panel
              </p>
              <h1 className="font-display text-3xl sm:text-4xl text-[var(--rca-ink)]">
                Studio Dashboard
              </h1>
              <p className="text-sm text-[var(--rca-ink-secondary)] leading-relaxed">
                Sign in with an authorized Google account to manage catalogue enquiries, workshop
                registrations, journals, orders, and users.
              </p>
            </div>
            <ThemeToggleButton />
          </div>

          <GoogleSignInButton requestDriveScope />

          {!isConfigured && (
            <div className="border-t border-[var(--rca-border)] pt-5 space-y-3">
              <div className="flex items-start gap-2 text-xs text-[var(--rca-gold-text)]">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Preview mode is available while live sign-in keys are being configured.
                </span>
              </div>
              <button
                type="button"
                onClick={() => enablePreviewStaff('richa.chandrawanshi.arts@gmail.com')}
                className="w-full rca-btn-primary py-3 text-xs"
              >
                Enter Preview Admin
              </button>
            </div>
          )}

          {user && !isAdmin && (
            <p className="text-xs text-[var(--rca-danger)]">
              Signed in as {user.email}, which does not currently have admin access (`isAdmin: true`).
            </p>
          )}
        </div>
      </div>
    );
  }

  const newEnquiriesCount = loadedSectionsRef.current.has('enquiries')
    ? data?.enquiries.filter((e) => e.status === 'new').length || 0
    : data?.counts?.enquiriesNew || 0;
  const newWsCount = loadedSectionsRef.current.has('workshop-registrations')
    ? (data?.workshopRegistrations || []).filter((w) => w.status === 'new').length
    : data?.counts?.workshopRegistrationsNew || 0;
  const newContactsCount = loadedSectionsRef.current.has('contact-messages')
    ? (data?.contactMessages || []).filter((c) => c.status === 'new').length
    : data?.counts?.contactMessagesNew || 0;
  const usersBadgeCount = loadedSectionsRef.current.has('users')
    ? data?.users?.length || 0
    : data?.counts?.usersTotal || 0;

  const navItems: {
    id: AdminTab;
    label: string;
    section: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Overview', section: 'Dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'enquiries',
      label: 'Catalogue Enquiries',
      section: 'Inbox & Orders',
      icon: <Inbox className="h-4 w-4" />,
      badge: newEnquiriesCount,
    },
    {
      id: 'workshop_registrations',
      label: 'Workshop Registrations',
      section: 'Inbox & Orders',
      icon: <UserCheck className="h-4 w-4" />,
      badge: newWsCount,
    },
    {
      id: 'contact_messages',
      label: 'Contact Messages',
      section: 'Inbox & Orders',
      icon: <MessageSquare className="h-4 w-4" />,
      badge: newContactsCount,
    },
    {
      id: 'orders',
      label: 'Orders & Payments',
      section: 'Inbox & Orders',
      icon: <PackageCheck className="h-4 w-4" />,
      badge: data?.orders.length || 0,
    },
    { id: 'catalogue', label: 'Catalogue & Sizes', section: 'Studio Content', icon: <Layers className="h-4 w-4" /> },
    { id: 'journal', label: 'Journals', section: 'Studio Content', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'workshops', label: 'Workshop Events', section: 'Studio Content', icon: <Calendar className="h-4 w-4" /> },
    {
      id: 'form_builder',
      label: 'Form Builder (Live)',
      section: 'Tools & Settings',
      icon: <SlidersHorizontal className="h-4 w-4" />,
    },
    {
      id: 'users',
      label: 'Users & Outreach',
      section: 'Tools & Settings',
      icon: <Users className="h-4 w-4" />,
      badge: usersBadgeCount,
    },
    { id: 'email_users', label: 'Email Composer', section: 'Tools & Settings', icon: <Mail className="h-4 w-4" /> },
    { id: 'hero_reels', label: 'Branding, Cloud & Reels', section: 'Tools & Settings', icon: <Film className="h-4 w-4" /> },
    { id: 'settings', label: 'Notifications & FCM', section: 'Tools & Settings', icon: <Bell className="h-4 w-4" /> },
    { id: 'launch', label: 'Launch Schedule', section: 'Tools & Settings', icon: <Rocket className="h-4 w-4" /> },
  ];

  const executeDirectDriveUpload = async (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels'
  ): Promise<{ url: string; provider: string }> => {
    setUploadingMedia(true);
    setUploadingFileLabel(`Uploading "${file.name}" to Cloud...`);
    try {
      const headers = await getAuthHeaders();
      const form = new FormData();
      form.append('file', file);
      form.append('folder', folder);
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        headers,
        body: form,
      });
      const json = (await res.json()) as {
        error?: string;
        asset?: MediaAssetRecord;
        provider?: string;
      };
      if (res.status === 503) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                integrations: {
                  firebaseAdmin: Boolean(prev.integrations?.firebaseAdmin),
                  razorpay: Boolean(prev.integrations?.razorpay),
                  mailer: Boolean(prev.integrations?.mailer),
                  googleDrive: false,
                },
              }
            : prev
        );
        const reconnectErr = new Error(
          json.error || 'Cloud (Google Drive) session expired. Please reconnect to upload.'
        );
        (reconnectErr as Error & { needsCloudConnect?: boolean }).needsCloudConnect = true;
        throw reconnectErr;
      }
      if (!res.ok || !json.asset) {
        throw new Error(json.error || 'Upload failed');
      }
      await loadSections(['media-assets'], true);
      return { url: json.asset.url, provider: json.provider || 'google_drive' };
    } finally {
      setUploadingMedia(false);
      setUploadingFileLabel(null);
    }
  };

  const requestCloudConnectForUpload = (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels',
    customMessage?: string
  ): Promise<{ url: string; provider: string }> => {
    if (pendingUploadRef.current) {
      pendingUploadRef.current.reject(
        new Error('Previous pending upload replaced by a new file.')
      );
      pendingUploadRef.current = null;
    }
    return new Promise((resolve, reject) => {
      pendingUploadRef.current = { file, folder, resolve, reject };
      setCloudGateError(null);
      setCloudGateReason(
        customMessage ||
          `Cloud Storage (Google Drive) is not connected yet. Connect first to upload "${file.name}".`
      );
      setCloudGateOpen(true);
    });
  };

  const uploadViaGoogleDriveApi = async (
    file: File,
    folder: 'hero-media' | 'catalogue' | 'journal' | 'reels'
  ): Promise<{ url: string; provider: string }> => {
    const cloudReadyNow =
      Boolean(data?.integrations?.googleDrive) ||
      driveConnected ||
      Boolean(getStoredGoogleDriveToken());

    if (!cloudReadyNow) {
      return requestCloudConnectForUpload(file, folder);
    }

    try {
      return await executeDirectDriveUpload(file, folder);
    } catch (err: unknown) {
      if (
        err instanceof Error &&
        (err as Error & { needsCloudConnect?: boolean }).needsCloudConnect
      ) {
        return requestCloudConnectForUpload(
          file,
          folder,
          `Your Google Drive Cloud session expired or disconnected. Please reconnect to upload "${file.name}".`
        );
      }
      throw err;
    }
  };

  const handleConnectFromCloudGate = async () => {
    setCloudGateConnecting(true);
    setCloudGateError(null);
    try {
      const ok = await connectDriveWithGoogle();
      if (!ok) {
        setCloudGateError(
          'Cloud connection was cancelled. Please allow Google Drive access in the popup to upload files.'
        );
        return;
      }
      setData((prev) =>
        prev
          ? {
              ...prev,
              integrations: {
                firebaseAdmin: Boolean(prev.integrations?.firebaseAdmin),
                razorpay: Boolean(prev.integrations?.razorpay),
                mailer: Boolean(prev.integrations?.mailer),
                googleDrive: true,
              },
            }
          : prev
      );
      void loadSections(['dashboard'], true);
      setCloudGateOpen(false);
      notify('Cloud Storage connected! Ready to upload.');

      const pending = pendingUploadRef.current;
      pendingUploadRef.current = null;
      if (pending) {
        try {
          const result = await executeDirectDriveUpload(pending.file, pending.folder);
          pending.resolve(result);
        } catch (uploadErr) {
          pending.reject(
            uploadErr instanceof Error ? uploadErr : new Error('Upload failed after connecting')
          );
        }
      }
    } catch (err: unknown) {
      setCloudGateError(
        err instanceof Error ? err.message : 'Unable to connect Google Drive Cloud storage.'
      );
    } finally {
      setCloudGateConnecting(false);
    }
  };

  const handleCloseCloudGate = () => {
    if (cloudGateConnecting) return;
    setCloudGateOpen(false);
    setCloudGateError(null);
    if (pendingUploadRef.current) {
      pendingUploadRef.current.reject(
        new Error('Upload paused — please connect Google Drive Cloud before uploading.')
      );
      pendingUploadRef.current = null;
    }
  };

  const deleteMediaViaGoogleDriveApi = async (asset: MediaAssetRecord): Promise<void> => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/admin/media/delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        assetId: asset.id,
        driveFileId: asset.driveFileId,
      }),
    });
    const json = (await res.json()) as { error?: string; alreadyMissingInDrive?: boolean };
    if (!res.ok) {
      throw new Error(json.error || 'Failed to delete media from Google Drive');
    }
    if (data) {
      setData({
        ...data,
        mediaAssets: (data.mediaAssets || []).filter((item) => item.id !== asset.id),
      });
    }
    notify(
      json.alreadyMissingInDrive
        ? `Removed "${asset.name}" from Cloud Vault (already absent from Drive).`
        : `Deleted "${asset.name}" from Google Drive and Cloud Vault.`
    );
    await loadSections(['media-assets'], true);
  };

  const executeToggleSettingFlag = async (
    key:
      | 'useDefaultSettingsRule'
      | 'useHardcodedAbout'
      | 'useHardcodedReels'
      | 'useHardcodedJournalCopy'
      | 'useHardcodedHero'
      | 'useHardcodedVisualizer'
      | 'useHardcodedCustomArtworks'
      | 'useHardcodedCatalogue',
    enabled: boolean,
    label: string
  ) => {
    if (!data || savingSettings) return;
    setSavingSettings(true);
    setError(null);
    // NEVER overwrite data.siteSettings with SEED_SITE_SETTINGS — preserve previously entered Firestore form data!
    setData((prev) =>
      prev
        ? {
            ...prev,
            [key]: enabled,
            siteSettings: {
              ...prev.siteSettings,
              [key]: enabled,
            },
          }
        : prev
    );
    try {
      await postAdmin('settings', {
        mode: 'toggles',
        toggles: { [key]: enabled },
      });
      setSettingsDirty(false);
      notify(
        enabled
          ? `${label}: Hardcoded mode ON (0 extra DB reads). Your saved Firestore data is preserved.`
          : `${label}: Firebase/Firestore mode ON. Website now uses your saved Firestore data.`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to update source toggle.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleToggleSettingFlag = (
    key:
      | 'useDefaultSettingsRule'
      | 'useHardcodedAbout'
      | 'useHardcodedReels'
      | 'useHardcodedJournalCopy'
      | 'useHardcodedHero'
      | 'useHardcodedVisualizer'
      | 'useHardcodedCustomArtworks'
      | 'useHardcodedCatalogue',
    enabled: boolean,
    label: string
  ) => {
    if (!data || savingSettings) return;
    setConfirmAction({
      title: enabled
        ? `Warning: Turn OFF Firebase for ${label}?`
        : `Switch ${label} to Firebase mode?`,
      message: enabled
        ? `Warning! You are switching "${label}" from live Firebase data to Hardcoded mode. The public website will stop showing your live Firestore edits and display built-in hardcoded defaults instead until you turn Firebase back ON. (Your saved Firestore data will NOT be deleted.)`
        : `This will save "${label}" in Firebase mode so the live website displays your saved Firestore data.`,
      confirmLabel: enabled ? 'Yes, Switch to Hardcoded' : 'Confirm & Save',
      tone: enabled ? 'danger' : 'default',
      onConfirm: () => executeToggleSettingFlag(key, enabled, label),
    });
  };

  const handleToggleDefaultRule = (enabled: boolean) => {
    void handleToggleSettingFlag('useDefaultSettingsRule', enabled, 'Default Settings');
  };

  const handleSaveSectionPatch = async (
    patch: Partial<SiteSettingsHome>,
    msg: string
  ) => {
    if (!data || savingSettings) return;
    setSavingSettings(true);
    setError(null);
    setData((prev) =>
      prev
        ? {
            ...prev,
            ...(typeof patch.useHardcodedHero === 'boolean'
              ? { useHardcodedHero: patch.useHardcodedHero }
              : {}),
            siteSettings: {
              ...prev.siteSettings,
              ...patch,
            },
          }
        : prev
    );
    try {
      await postAdmin('settings', {
        mode: 'section',
        patch,
      });
      setSettingsDirty(false);
      if (patch.brandLogoUrl !== undefined || patch.brandName !== undefined || patch.about) {
        setLiveBranding((prev) => ({
          brandName:
            typeof patch.brandName === 'string' && patch.brandName.trim()
              ? patch.brandName.trim()
              : prev.brandName,
          brandLogoUrl:
            patch.brandLogoUrl !== undefined
              ? patch.brandLogoUrl?.trim() || null
              : prev.brandLogoUrl,
          adminName: patch.about?.adminName?.trim() || prev.adminName,
          adminTitle: patch.about?.adminTitle?.trim() || prev.adminTitle,
          adminPhotoUrl: patch.about?.adminPhotoUrl?.trim() || prev.adminPhotoUrl,
        }));
      }
      notify(msg);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveSettings = async (
    nextSettings: SiteSettingsHome,
    msg: string,
    options?: { useDefaultRule?: boolean }
  ) => {
    if (!data || savingSettings) return;
    const useDefaultRule =
      typeof options?.useDefaultRule === 'boolean'
        ? options.useDefaultRule
        : Boolean(data.useDefaultSettingsRule);
    setSavingSettings(true);
    setError(null);
    // Preserve Firestore form values in state even when useDefaultRule is true
    const preservedNext: SiteSettingsHome = {
      ...nextSettings,
      useDefaultSettingsRule: useDefaultRule,
      useHardcodedAbout: data.useHardcodedAbout !== false,
      useHardcodedReels: data.useHardcodedReels !== false,
      useHardcodedJournalCopy: data.useHardcodedJournalCopy !== false,
      useHardcodedHero: data.useHardcodedHero !== false,
      useHardcodedVisualizer: data.useHardcodedVisualizer !== false,
      useHardcodedCustomArtworks: data.useHardcodedCustomArtworks === true,
      useHardcodedCatalogue: data.useHardcodedCatalogue === true,
    };
    setData((prev) =>
      prev
        ? {
            ...prev,
            useDefaultSettingsRule: useDefaultRule,
            siteSettings: preservedNext,
          }
        : prev
    );
    try {
      await postAdmin('settings', {
        data: preservedNext,
        useDefaultSettingsRule: useDefaultRule,
        preserveToggles: true,
      });
      setSettingsDirty(false);
      notify(
        useDefaultRule
          ? 'Saved to Firestore (Default Rule still ON — turn OFF to apply on live website).'
          : msg
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddReel = () => {
    if (!data || !newReelUrl.trim() || !newReelTitle.trim()) return;
    const nextReel: InstagramReelItem = {
      id: `reel_${Date.now()}`,
      title: newReelTitle.trim(),
      caption: newReelCaption.trim() || 'Process & detail.',
      reelUrl: newReelUrl.trim(),
      videoUrl: newReelVideoUrl.trim() || null,
      thumbnailUrl: newReelThumb.trim() || '/images/gallery-lotus.svg',
      order: data.siteSettings.reels.length + 1,
      active: true,
    };
    const nextSettings: SiteSettingsHome = {
      ...data.siteSettings,
      reels: [...data.siteSettings.reels, nextReel],
    };
    setNewReelUrl('');
    setNewReelVideoUrl('');
    setNewReelTitle('');
    setNewReelCaption('');
    setData({ ...data, siteSettings: nextSettings });
    setSettingsDirty(true);
    notify('Reel staged. Click "Save Reels" to publish.');
  };

  const handleMoveReel = (index: number, delta: -1 | 1) => {
    if (!data) return;
    const list = [...data.siteSettings.reels].sort((a, b) => a.order - b.order);
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const temp = list[index];
    list[index] = list[targetIdx];
    list[targetIdx] = temp;
    const reordered = list.map((r, i) => ({ ...r, order: i + 1 }));
    setData({ ...data, siteSettings: { ...data.siteSettings, reels: reordered } });
    setSettingsDirty(true);
  };

  const confirmSubtotal = confirmingEnquiry
    ? confirmingEnquiry.items.reduce((sum, it, i) => sum + (unitPrices[i] || 0) * it.quantity, 0)
    : 0;
  const confirmTotal = Math.max(0, confirmSubtotal + shippingInr - discountInr);

  const issuePaymentLinkForOrder = async (params: {
    order: OrderRecord;
    method: PaymentMethod;
    purpose: PaymentPurpose;
    amountInr: number;
  }) => {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/payments/razorpay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        orderId: params.order.id,
        orderSnapshot: params.order,
        method: params.method,
        purpose: params.purpose,
        amountInr: Math.max(1, params.amountInr),
      }),
    });
    const json = (await res.json()) as {
      error?: string;
      isSimulated?: boolean;
      payment?: PaymentRecord;
      portalUrl?: string;
      paymentUrl?: string;
      emailResult?: { sent: boolean; status: string } | null;
    };
    if (!res.ok) {
      throw new Error(json.error || 'Failed to generate payment link');
    }
    if (json.payment) {
      await savePaymentDirectToFirestore(params.order.id, json.payment).catch(() => {});
    }
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const portalUrl = json.portalUrl || `${origin}/pay/${params.order.orderRef}`;
    const paymentUrl = json.paymentUrl || json.payment?.razorpayShortUrl || portalUrl;
    return {
      isSimulated: json.isSimulated,
      portalUrl,
      paymentUrl,
      emailResult: json.emailResult || null,
    };
  };

  const renderInlinePaymentFields = (totalInr: number) => {
    const suggestedAdvance = Math.round(totalInr * 0.5);
    const effectiveAmount =
      inlinePayAmount > 0 ? inlinePayAmount : inlinePayPurpose === 'advance' ? suggestedAdvance : totalInr;

    return (
      <div className="border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-3.5 space-y-3 rounded-sm">
        <label className="flex items-center gap-2 font-medium text-[var(--rca-ink)] cursor-pointer select-none">
          <input
            type="checkbox"
            checked={generateLinkNow}
            onChange={(e) => setGenerateLinkNow(e.target.checked)}
          />
          <span>Generate Payment Link &amp; email customer right now</span>
        </label>

        {generateLinkNow && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
            <div>
              <label className="block text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] mb-1">
                Payment Method
              </label>
              <select
                value={inlinePayMethod}
                onChange={(e) => setInlinePayMethod(e.target.value as PaymentMethod)}
                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
              >
                <option value="both">Both (Razorpay Link + UPI QR)</option>
                <option value="razorpay_link">Razorpay Only (Link &amp; Checkout)</option>
                <option value="razorpay_qr">QR Only (Razorpay Dynamic UPI QR)</option>
                <option value="manual_upi">Manual Studio UPI QR</option>
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] mb-1">
                Purpose
              </label>
              <select
                value={inlinePayPurpose}
                onChange={(e) => {
                  const nextPurpose = e.target.value as PaymentPurpose;
                  setInlinePayPurpose(nextPurpose);
                  if (totalInr > 0) {
                    setInlinePayAmount(
                      nextPurpose === 'advance' ? Math.round(totalInr * 0.5) : totalInr
                    );
                  }
                }}
                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
              >
                <option value="advance">Advance</option>
                <option value="full">Full Payment</option>
                <option value="balance">Balance</option>
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)]">
                  Link Amount (INR)
                </label>
                {totalInr > 0 && (
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePayPurpose('advance');
                        setInlinePayAmount(Math.max(1, Math.round(totalInr * 0.5)));
                      }}
                      className="text-[9px] underline text-[var(--rca-gold-text)]"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInlinePayPurpose('full');
                        setInlinePayAmount(totalInr);
                      }}
                      className="text-[9px] underline text-[var(--rca-gold-text)]"
                    >
                      100%
                    </button>
                  </span>
                )}
              </div>
              <input
                type="number"
                min={1}
                value={effectiveAmount || ''}
                placeholder={totalInr > 0 ? String(totalInr) : 'Amount'}
                onChange={(e) => setInlinePayAmount(Number(e.target.value) || 0)}
                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>
        )}
      </div>
    );
  };

  const activeEmailRecipients =
    emailAudience === 'single'
      ? [singleEmailTarget].filter(Boolean)
      : emailAudience === 'all_users'
      ? (data?.users || []).map((u) => u.email).filter(Boolean)
      : selectedUserEmails;

  const mailtoHref =
    activeEmailRecipients.length > 0
      ? `mailto:${
          emailAudience === 'single' ? encodeURIComponent(activeEmailRecipients[0]) : ''
        }?${
          emailAudience !== 'single'
            ? `bcc=${encodeURIComponent(activeEmailRecipients.join(','))}&`
            : ''
        }subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
      : null;

  const canHardDelete = data?.actor.role === 'owner';

  const openDeleteModal = (
    target:
      | { kind: 'enquiry'; record: EnquiryRecord }
      | { kind: 'workshop_registration'; record: WorkshopRegistrationRecord }
      | { kind: 'order'; record: OrderWithExtras }
  ) => {
    setDeleteTarget(target);
    setDeleteStep(1);
    setDeleteAckChecked(false);
    setDeleteRefInput('');
  };

  const closeDeleteModal = () => {
    if (deletingRecord) return;
    setDeleteTarget(null);
    setDeleteStep(1);
    setDeleteAckChecked(false);
    setDeleteRefInput('');
  };

  const handleConfirmDeleteRecord = async () => {
    if (!deleteTarget) return;
    setDeletingRecord(true);
    try {
      if (deleteTarget.kind === 'enquiry') {
        const id = deleteTarget.record.id;
        await postAdmin('enquiries', { id }, 'DELETE');
        setData((prev) =>
          prev
            ? {
                ...prev,
                enquiries: prev.enquiries.filter((e) => e.id !== id),
              }
            : prev
        );
        notify(`Enquiry for ${deleteTarget.record.customerName} permanently deleted.`);
      } else if (deleteTarget.kind === 'workshop_registration') {
        const id = deleteTarget.record.id;
        await postAdmin('workshop-registrations', { id }, 'DELETE');
        setData((prev) =>
          prev
            ? {
                ...prev,
                workshopRegistrations: (prev.workshopRegistrations || []).filter(
                  (r) => r.id !== id
                ),
              }
            : prev
        );
        notify(
          `Workshop registration for ${deleteTarget.record.customerName} permanently deleted.`
        );
      } else {
        const id = deleteTarget.record.id;
        const ref = deleteTarget.record.orderRef;
        await postAdmin('orders', { id }, 'DELETE');
        setData((prev) =>
          prev
            ? {
                ...prev,
                orders: prev.orders.filter((o) => o.id !== id),
              }
            : prev
        );
        notify(`Order ${ref} permanently deleted.`);
      }
      setDeleteTarget(null);
      setDeleteStep(1);
      setDeleteAckChecked(false);
      setDeleteRefInput('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to delete record');
    } finally {
      setDeletingRecord(false);
    }
  };

  return (
    <div
      translate="no"
      className="notranslate min-h-screen bg-[var(--rca-admin-bg)] flex flex-col lg:flex-row relative"
    >
      {sidebarOpen && (
        <div
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      {/* Clean Single Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#111111] text-white flex flex-col justify-between overflow-y-auto transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:z-30 lg:translate-x-0 shrink-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div>
          <div className="p-5 border-b border-[#262522] space-y-3">
            <div className="flex items-center justify-between gap-2">
              {(() => {
                const adminLogo = resolveBrandLogo('/images/rca-logo-dark.png');
                const adminBrandName =
                  liveBranding.brandName?.trim() || 'Richa Chandrawanshi Arts';
                return (
                  <Link
                    href="/"
                    target="_blank"
                    aria-label={adminBrandName}
                    className="flex items-center gap-2.5 min-w-0"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={adminLogo.darkSrc}
                      alt={adminBrandName}
                      width={800}
                      height={439}
                      className="h-11 w-auto max-w-[190px] object-contain shrink-0"
                    />
                  </Link>
                );
              })()}
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden text-[#A39E93] hover:text-white"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2.5 min-w-0 pt-2 border-t border-[#22211E]">
              {((loadedSectionsRef.current.has('settings')
                ? data?.siteSettings.about?.adminPhotoUrl
                : liveBranding.adminPhotoUrl) ||
                data?.siteSettings.about?.adminPhotoUrl) && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`sidebar-avatar-${
                    (loadedSectionsRef.current.has('settings')
                      ? data?.siteSettings.about?.adminPhotoUrl
                      : liveBranding.adminPhotoUrl) ||
                    data?.siteSettings.about?.adminPhotoUrl
                  }`}
                  src={resolveMediaUrl(
                    (loadedSectionsRef.current.has('settings')
                      ? data?.siteSettings.about?.adminPhotoUrl
                      : liveBranding.adminPhotoUrl) ||
                      data?.siteSettings.about?.adminPhotoUrl
                  )}
                  alt={
                    (loadedSectionsRef.current.has('settings')
                      ? data?.siteSettings.about?.adminName
                      : liveBranding.adminName) ||
                    data?.siteSettings.about?.adminName ||
                    'Admin'
                  }
                  className="h-8 w-8 rounded-full object-cover border border-[#DFC072]/60 shrink-0"
                />
              )}
              <div className="min-w-0">
                <p className="font-display text-base leading-tight text-white truncate">
                  {(loadedSectionsRef.current.has('settings')
                    ? data?.siteSettings.about?.adminName?.trim()
                    : liveBranding.adminName?.trim()) ||
                    data?.siteSettings.about?.adminName?.trim() ||
                    'Richa Chandrawanshi'}
                </p>
                <p className="font-ui text-[9px] uppercase tracking-[0.2em] text-[#DFC072] truncate">
                  {(loadedSectionsRef.current.has('settings')
                    ? data?.siteSettings.about?.adminTitle?.trim()
                    : liveBranding.adminTitle?.trim()) ||
                    data?.siteSettings.about?.adminTitle?.trim() ||
                    'Admin Dashboard'}
                </p>
              </div>
            </div>
          </div>

          <nav className="p-3 space-y-4">
            {(['Dashboard', 'Inbox & Orders', 'Studio Content', 'Tools & Settings'] as const).map((sec) => (
              <div key={sec} className="space-y-1">
                {sec !== 'Dashboard' && (
                  <p className="px-3 pt-1 pb-0.5 font-ui text-[9px] uppercase tracking-[0.2em] text-[#7F7A70]">
                    {sec}
                  </p>
                )}
                {navItems
                  .filter((item) => item.section === sec)
                  .map((item) => {
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTab(item.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 text-left text-[11px] font-ui uppercase tracking-[0.11em] rounded-sm transition-colors ${
                          active
                            ? 'bg-[#1E1D1A] text-[#DFC072] border-l-2 border-[#DFC072]'
                            : 'text-[#C7C2B8] hover:bg-[#1A1917] hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          {item.icon}
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span className="rounded-full bg-[#2A2823] px-2 py-0.5 text-[10px] text-[#DFC072] shrink-0">
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#262522] space-y-2 text-[11px] text-[#9E9990]">
          <p className="truncate text-[#E5E0D5]">{data?.actor.email || previewStaffEmail}</p>
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 text-white hover:text-[#DFC072]"
          >
            <span>View Live Website</span>
            <ExternalLink className="h-3 w-3" />
          </Link>
        </div>
      </aside>

      {/* Main Content Area — Single Clean Top Bar (no repeating header) */}
      <div className="flex-1 min-w-0 flex flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 bg-[var(--rca-header-bg)] backdrop-blur-xl border-b border-[var(--rca-border)] px-5 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 border border-[var(--rca-border)] bg-[var(--rca-card)]"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <h1 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)] leading-tight truncate">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {settingsDirty && (
              <span className="hidden md:inline-flex items-center rounded-full border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1 font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                Unsaved edits
              </span>
            )}
            <ThemeToggleButton />
            <button
              type="button"
              onClick={refreshActiveTab}
              disabled={fetching}
              className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 sm:px-3.5 py-2 font-ui text-xs uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)] transition-colors"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${fetching ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <div>
              <GoogleSignInButton compact />
            </div>
          </div>
        </header>

        <div className="p-5 sm:p-8 space-y-6 flex-1">
          {uploadingFileLabel && (
            <div
              role="status"
              className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 border border-[var(--rca-gold)] bg-[#111111] px-5 py-3 text-xs text-white shadow-2xl"
            >
              <RefreshCw className="h-4 w-4 animate-spin text-[#DFC072]" />
              <span className="font-ui uppercase tracking-[0.12em]">{uploadingFileLabel}</span>
            </div>
          )}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-6 right-6 z-[80] max-w-sm w-[calc(100vw-3rem)] rounded-2xl border border-emerald-500/50 bg-[var(--rca-card)] px-4 py-3.5 shadow-2xl flex items-start gap-3"
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-[var(--rca-success)]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-success)] font-semibold">
                  Saved
                </p>
                <p className="text-xs text-[var(--rca-ink)] mt-0.5 leading-snug">{toast}</p>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss saved notification"
                className="text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="fixed bottom-6 left-6 z-[80] max-w-md w-[calc(100vw-3rem)] rounded-2xl border border-red-500/50 bg-[var(--rca-card)] px-4 py-3.5 shadow-2xl flex items-start gap-3"
            >
              <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-500/15 text-[var(--rca-danger)]">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-danger)] font-semibold">
                  Error
                </p>
                <p className="text-xs text-[var(--rca-ink)] mt-0.5 leading-snug">{error}</p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)] p-0.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {!data ||
          (fetching &&
            TAB_REQUIRED_SECTIONS[tab].some((s) => !loadedSectionsRef.current.has(s))) ||
          (loadingSubTab &&
            ((tab === 'catalogue' && !loadedCataloguePartsRef.current.has(catalogueSubTab === 'artworks' ? 'artworks' : catalogueSubTab)) ||
              (tab === 'workshops' && !loadedWorkshopPartsRef.current.has(workshopsSubTab)) ||
              (tab === 'launch' && !loadedCataloguePartsRef.current.has('themes')))) ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ShimmerBlock key={i} className="h-28 w-full border border-[var(--rca-border)]" />
                ))}
              </div>
              <ShimmerBlock className="h-72 w-full border border-[var(--rca-border)]" />
            </div>
          ) : (
            <>
              {/* Persistent compact strip whenever Cloud is not connected on non-overview tabs */}
              {!(Boolean(data.integrations?.googleDrive) || driveConnected) &&
                tab !== 'dashboard' && (
                  <div className="mb-5 rounded-xl border border-amber-500/50 bg-amber-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2.5 text-[var(--rca-ink)]">
                      <Cloud className="h-4 w-4 text-amber-600 shrink-0" />
                      <span>
                        <strong>Cloud not connected.</strong> Connect Google Drive before uploading images or videos.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setCloudGateError(null);
                        setCloudGateReason(
                          'Connect Google Drive Cloud Storage to enable image and video uploads across all tabs.'
                        );
                        setCloudGateOpen(true);
                      }}
                      className="rca-btn-primary rounded-lg px-3.5 py-1.5 text-[10px]"
                    >
                      Connect Cloud Now
                    </button>
                  </div>
                )}

              {/* OVERVIEW */}
              {tab === 'dashboard' && (
                <div className="space-y-6">
                  {(() => {
                    const cloudReady = Boolean(data.integrations?.googleDrive) || driveConnected;
                    return (
                      <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] px-5 py-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3">
                          <div className="h-10 w-10 rounded-xl border border-[var(--rca-border)] bg-[var(--rca-gold-tint)] flex items-center justify-center shrink-0">
                            <Cloud className="h-5 w-5 text-[var(--rca-gold-text)]" />
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display text-xl text-[var(--rca-ink)]">
                                Cloud Storage Connection
                              </p>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                                  cloudReady
                                    ? 'border-emerald-500/40 bg-emerald-500/10 text-[var(--rca-success)]'
                                    : 'border-amber-500/40 bg-amber-500/10 text-amber-600'
                                }`}
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>{cloudReady ? 'Connected' : 'Not Connected'}</span>
                              </span>
                            </div>
                            <p className="text-xs text-[var(--rca-ink-muted)] mt-0.5">
                              {cloudReady
                                ? `Cloud media sync is active${user?.email ? ` (${user.email})` : ''} · ${(data.mediaAssets || []).length} stored files`
                                : 'Connect your Google account so artwork images, videos, and reels sync to Cloud Storage.'}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={connectingCloudOverview}
                            onClick={async () => {
                              setConnectingCloudOverview(true);
                              setError(null);
                              try {
                                const ok = await connectDriveWithGoogle();
                                await loadSections(['dashboard'], true);
                                if (ok) {
                                  notify('Cloud storage connected successfully.');
                                } else {
                                  setError(
                                    'Cloud authorization was cancelled. Please allow permission in the Google popup.'
                                  );
                                }
                              } catch (err: unknown) {
                                setError(
                                  err instanceof Error ? err.message : 'Unable to connect Cloud storage'
                                );
                              } finally {
                                setConnectingCloudOverview(false);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 font-ui text-[10px] uppercase tracking-[0.12em] transition-all ${
                              cloudReady
                                ? 'border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] text-[var(--rca-ink)] hover:border-[var(--rca-gold)]'
                                : 'rca-btn-primary'
                            }`}
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${connectingCloudOverview ? 'animate-spin' : ''}`}
                            />
                            <span>
                              {connectingCloudOverview
                                ? 'Connecting...'
                                : cloudReady
                                ? 'Refresh Cloud'
                                : 'Connect to Cloud'}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setTab('hero_reels')}
                            className="rca-btn-secondary rounded-xl px-3.5 py-2 text-[10px]"
                          >
                            Open Cloud Vault
                          </button>
                        </div>
                      </div>
                    );
                  })()}

                  <AdminAnalytics
                    orders={data.orders}
                    enquiries={data.enquiries}
                    workshopRegistrations={data.workshopRegistrations || []}
                    contactMessages={data.contactMessages || []}
                    artworks={data.catalogue.artworks}
                    users={data.users || []}
                    counts={data.counts}
                  />

                  <div className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 className="font-display text-2xl text-[var(--rca-ink)]">Quick Actions</h2>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({
                            title: 'Sync Seed Data?',
                            message:
                              'This will write default catalogue seed records to the database. Continue?',
                            confirmLabel: 'Yes, Sync Data',
                            onConfirm: async () => {
                              try {
                                await postAdmin('seed', {});
                                notify('Catalogue records synced.');
                              } catch (err: unknown) {
                                setError(err instanceof Error ? err.message : 'Unable to sync');
                              }
                            },
                          })
                        }
                        className="rca-btn-secondary rounded-xl px-4 py-1.5 text-[10px]"
                      >
                        Sync Seed Data
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setTab('enquiries')}
                        className="rounded-xl border border-[var(--rca-border)] p-4 text-left hover:border-[var(--rca-gold)] hover:shadow-xs transition-all"
                      >
                        <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          {newEnquiriesCount} New
                        </p>
                        <p className="mt-1 font-display text-xl">Review Catalogue Enquiries</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('workshop_registrations')}
                        className="rounded-xl border border-[var(--rca-border)] p-4 text-left hover:border-[var(--rca-gold)] hover:shadow-xs transition-all"
                      >
                        <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          {newWsCount} Pending
                        </p>
                        <p className="mt-1 font-display text-xl">Manage Workshop Sign-Ups</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('catalogue')}
                        className="rounded-xl border border-[var(--rca-border)] p-4 text-left hover:border-[var(--rca-gold)] hover:shadow-xs transition-all"
                      >
                        <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          Catalogue &amp; AI
                        </p>
                        <p className="mt-1 font-display text-xl">Manage Artworks &amp; Sizes</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('journal')}
                        className="rounded-xl border border-[var(--rca-border)] p-4 text-left hover:border-[var(--rca-gold)] hover:shadow-xs transition-all"
                      >
                        <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          Journals &amp; AI
                        </p>
                        <p className="mt-1 font-display text-xl">Write &amp; Publish Journals</p>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* CATALOGUE ENQUIRIES (Strictly Catalogue Order Requests & Bespoke Consultations) */}
              {tab === 'enquiries' && (
                <div className="space-y-4">
                  <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-4 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <input
                        value={enquiryQuery}
                        onChange={(e) => setEnquiryQuery(e.target.value)}
                        placeholder="Search by customer, email, phone, artwork, or city..."
                        className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs w-full sm:max-w-sm"
                      />
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-xs text-[var(--rca-ink-muted)]">
                          Showing {filteredEnquiries.length} of {data.enquiries.length}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setFormBuilderTarget('enquiry');
                            setTab('form_builder');
                          }}
                          className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          <span>Customize Enquiry Form</span>
                        </button>
                        <ExportButtons
                          compact
                          buildDataset={() => ({
                            filenameBase: `rca-enquiries-${new Date().toISOString().slice(0, 10)}`,
                            title: 'Catalogue Enquiries & Consultations',
                            subtitle: `Filter: ${enquiryFilter} (${filteredEnquiries.length} rows)`,
                            headers: [
                              'Customer',
                              'Email',
                              'WhatsApp',
                              'Type',
                              'Artworks & Sizes',
                              'City / Pincode',
                              'Expected Date',
                              'Notes',
                              'Status',
                              'Submitted At',
                            ],
                            rows: filteredEnquiries.map((e) => [
                              e.customerName,
                              e.email || '',
                              e.whatsappNumber,
                              e.type.replace(/_/g, ' '),
                              e.items.map((i) => `${i.artworkName} (${i.sizeInches}) x${i.quantity}`).join('; '),
                              `${e.city}, ${e.state} - ${e.pincode}`,
                              e.expectedDeliveryDate,
                              e.customizationNotes,
                              e.status,
                              e.createdAt.slice(0, 16).replace('T', ' '),
                            ]),
                          })}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label htmlFor="admin-enquiry-status-filter" className="text-[11px] font-ui uppercase tracking-wider text-[var(--rca-ink-muted)]">
                        Filter:
                      </label>
                      <select
                        id="admin-enquiry-status-filter"
                        value={enquiryFilter}
                        onChange={(e) =>
                          setEnquiryFilter(
                            e.target.value as
                              | 'pending'
                              | 'order_request'
                              | 'consultation'
                              | 'converted_to_order'
                              | 'archived'
                              | 'all'
                          )
                        }
                        className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
                      >
                        <option value="pending">
                          Pending ({data.enquiries.filter((e) => e.status === 'new' || e.status === 'in_review').length})
                        </option>
                        <option value="order_request">
                          Order Requests ({data.enquiries.filter((e) => e.type === 'order_request').length})
                        </option>
                        <option value="consultation">
                          Bespoke Consultations ({data.enquiries.filter((e) => e.type === 'consultation').length})
                        </option>
                        <option value="converted_to_order">
                          Confirmed → Orders ({data.enquiries.filter((e) => e.status === 'converted_to_order').length})
                        </option>
                        <option value="archived">
                          Archived ({data.enquiries.filter((e) => e.status === 'archived').length})
                        </option>
                        <option value="all">All Enquiries ({data.enquiries.length})</option>
                      </select>
                    </div>
                  </div>

                  {filteredEnquiries.length === 0 ? (
                    <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-12 text-center text-sm text-[var(--rca-ink-muted)]">
                      No catalogue enquiries match this filter.
                    </div>
                  ) : (
                    filteredEnquiries.map((enq) => {
                      const waHref = buildWhatsAppHref(
                        enq.whatsappNumber,
                        `Hello ${enq.customerName}, regarding your artwork enquiry at Richa Chandrawanshi Arts (${enq.items
                          .map((i) => i.artworkName)
                          .join(', ')}):`
                      );
                      return (
                        <div
                          key={enq.id}
                          className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 shadow-xs"
                        >
                          <div className="space-y-1.5 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-ui text-[10px] uppercase tracking-[0.14em] bg-[var(--rca-surface-muted)] px-2.5 py-0.5">
                                {enq.type.replace(/_/g, ' ')}
                              </span>
                              <span
                                className={`font-ui text-[10px] uppercase tracking-[0.14em] border px-2.5 py-0.5 ${
                                  STATUS_BADGE[enq.status] || STATUS_BADGE.draft
                                }`}
                              >
                                {enq.status.replace(/_/g, ' ')}
                              </span>
                              {enq.linkedOrderRef && (
                                <Link
                                  href={`/pay/${enq.linkedOrderRef}`}
                                  target="_blank"
                                  className="text-xs underline text-[var(--rca-gold-text)] font-medium"
                                >
                                  {enq.linkedOrderRef}
                                </Link>
                              )}
                              <span className="text-[11px] text-[var(--rca-ink-muted)]">
                                · {enq.createdAt.slice(0, 10)}
                              </span>
                            </div>
                            <p className="font-display text-2xl text-[var(--rca-ink)]">
                              {enq.customerName} · {enq.whatsappNumber}
                            </p>
                            <p className="text-xs text-[var(--rca-ink-secondary)]">
                              {enq.email ? `${enq.email} · ` : ''}IG: {enq.instagramId} · {enq.city},{' '}
                              {enq.state} ({enq.pincode})
                            </p>
                            <p className="text-xs text-[var(--rca-ink)]">
                              Items:{' '}
                              {enq.items
                                .map((i) => `${i.artworkName} [${i.sizeInches}] × ${i.quantity}`)
                                .join(' | ')}
                            </p>
                            <p className="text-xs text-[var(--rca-ink-muted)]">
                              Notes: {enq.customizationNotes} · Expected: {enq.expectedDeliveryDate}
                            </p>
                            {enq.customAnswers && Object.keys(enq.customAnswers).length > 0 && (
                              <p className="text-xs text-[var(--rca-gold-text)]">
                                Extra Fields:{' '}
                                {Object.entries(enq.customAnswers)
                                  .map(([k, v]) => `${k}: ${v}`)
                                  .join(' | ')}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {enq.email && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEmailAudience('single');
                                  setSingleEmailTarget(enq.email || '');
                                  setEmailSubject(`Regarding your Enquiry · ${enq.items[0]?.artworkName || 'Richa Chandrawanshi Arts'}`);
                                  setTab('email_users');
                                }}
                                className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                              >
                                <Mail className="h-3.5 w-3.5" />
                                <span>Email</span>
                              </button>
                            )}
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 border border-[#25D366]/60 bg-[#19281E] text-white px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em]"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            )}
                            {enq.status !== 'converted_to_order' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmingEnquiry(enq);
                                  setUnitPrices(enq.items.map(() => 0));
                                  setShippingInr(0);
                                  setDiscountInr(0);
                                  setOrderNotes(enq.customizationNotes);
                                  setGenerateLinkNow(true);
                                  setInlinePayMethod('razorpay_link');
                                  setInlinePayPurpose('advance');
                                  setInlinePayAmount(0);
                                }}
                                className="rca-btn-primary px-4 py-2 text-xs"
                              >
                                Confirm &amp; Create Order
                              </button>
                            )}
                            <select
                              value={enq.status}
                              aria-label={`Change status for ${enq.customerName}`}
                              onChange={(e) => {
                                const nextStatus = e.target.value as EnquiryRecord['status'];
                                if (nextStatus === enq.status) return;
                                setConfirmAction({
                                  title: 'Update Enquiry Status?',
                                  message: `Change status for "${enq.customerName}" from "${enq.status.replace(/_/g, ' ')}" to "${nextStatus.replace(/_/g, ' ')}"?`,
                                  confirmLabel: 'Confirm & Save',
                                  onConfirm: async () => {
                                    try {
                                      await postAdmin('enquiries', {
                                        id: enq.id,
                                        status: nextStatus,
                                      });
                                      notify(
                                        `Enquiry marked as ${nextStatus.replace(/_/g, ' ')}.`
                                      );
                                    } catch (err: unknown) {
                                      setError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Unable to update enquiry'
                                      );
                                    }
                                  },
                                });
                              }}
                              className="border border-[var(--rca-border-strong)] px-2.5 py-2 text-xs"
                            >
                              <option value="new">New</option>
                              <option value="in_review">In Review</option>
                              <option value="converted_to_order">Confirmed → Order</option>
                              <option value="archived">Archived</option>
                            </select>
                            {canHardDelete && (
                              <button
                                type="button"
                                onClick={() => openDeleteModal({ kind: 'enquiry', record: enq })}
                                title="Delete enquiry permanently (Admin only)"
                                aria-label={`Delete enquiry from ${enq.customerName}`}
                                className="inline-flex items-center gap-1 border border-red-500/40 bg-red-500/8 px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-danger)] hover:bg-red-500 hover:text-white transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* SEPARATE WORKSHOP REGISTRATIONS TABLE (WITH PER-WORKSHOP FILTER & PDF/EXCEL/CSV EXPORT) */}
              {tab === 'workshop_registrations' && (
                <div className="space-y-4">
                  {/* Per-Workshop Quick Selector Cards */}
                  <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-ui text-[10px] uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          View Registrations Per Workshop
                        </p>
                        <h3 className="font-display text-xl text-[var(--rca-ink)]">
                          Select a Workshop to View Its Participants
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setFormBuilderTarget('workshop');
                          setTab('form_builder');
                        }}
                        className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3.5 py-2 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Customize Registration Form</span>
                      </button>
                    </div>

                    <div className="pt-1 space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <label
                          htmlFor="ws-participant-select"
                          className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] shrink-0"
                        >
                          Select Workshop:
                        </label>
                        <select
                          id="ws-participant-select"
                          value={wsRegEventFilter}
                          onChange={(e) => setWsRegEventFilter(e.target.value)}
                          className="w-full sm:max-w-lg rounded-xl border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-3.5 py-2.5 text-xs font-medium text-[var(--rca-ink)]"
                        >
                          <option value="all">
                            All Workshops ({data.workshopRegistrations?.length || 0} total registrations)
                          </option>
                          {wsWorkshopGroups.map((wg) => (
                            <option key={wg.key} value={wg.key}>
                              {wg.title} — {wg.city} · {wg.date} ({wg.total} reg
                              {wg.confirmedCount > 0 ? `, ${wg.confirmedCount} confirmed` : ''}
                              {wg.newCount > 0 ? `, ${wg.newCount} new` : ''})
                            </option>
                          ))}
                        </select>
                      </div>

                      {wsRegEventFilter !== 'all' &&
                        (() => {
                          const selectedWg = wsWorkshopGroups.find((g) => g.key === wsRegEventFilter);
                          if (!selectedWg) return null;
                          return (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)] px-3.5 py-2 text-xs">
                              <span className="text-[var(--rca-ink)]">
                                <strong>{selectedWg.title}</strong> · {selectedWg.city} · {selectedWg.date} ·{' '}
                                {selectedWg.total} total ({selectedWg.confirmedCount} confirmed,{' '}
                                {selectedWg.newCount} new)
                              </span>
                              <button
                                type="button"
                                onClick={() => setWsRegEventFilter('all')}
                                className="font-ui text-[10px] uppercase tracking-[0.12em] underline text-[var(--rca-gold-text)]"
                              >
                                Show All
                              </button>
                            </div>
                          );
                        })()}
                    </div>
                  </div>

                  <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          {wsRegEventFilter === 'all'
                            ? 'All Workshop Registrations'
                            : `Workshop: ${wsWorkshopGroups.find((g) => g.key === wsRegEventFilter)?.title || wsRegEventFilter}`}
                        </p>
                        <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                          Participants ({filteredWsRegs.length})
                        </h2>
                      </div>
                      <ExportButtons
                        buildDataset={() => {
                          const selectedTitle =
                            wsRegEventFilter === 'all'
                              ? 'All Workshops'
                              : wsWorkshopGroups.find((g) => g.key === wsRegEventFilter)?.title ||
                                wsRegEventFilter;
                          const extraKeys = Array.from(
                            new Set(
                              filteredWsRegs.flatMap((r) =>
                                r.customAnswers ? Object.keys(r.customAnswers) : []
                              )
                            )
                          );
                          return {
                            filenameBase: `rca-workshop-registrations-${new Date().toISOString().slice(0, 10)}`,
                            title: `Workshop Registrations — ${selectedTitle}`,
                            subtitle: `Status: ${wsRegFilter} (${filteredWsRegs.length} participants)`,
                            headers: [
                              'Name',
                              'Email',
                              'WhatsApp',
                              'Workshop',
                              'Type',
                              'Location / City',
                              'Date',
                              'Time',
                              'Notes',
                              ...extraKeys,
                              'Status',
                              'Order Ref',
                              'Submitted At',
                            ],
                            rows: filteredWsRegs.map((r) => [
                              r.customerName,
                              r.email,
                              r.whatsappNumber,
                              r.eventTitle,
                              r.workshopType,
                              r.location || r.city,
                              r.preferredDate || r.eventDate,
                              r.preferredTime || '',
                              r.notes,
                              ...extraKeys.map((k) => r.customAnswers?.[k] || ''),
                              r.status,
                              r.linkedOrderRef || '',
                              r.createdAt.slice(0, 16).replace('T', ' '),
                            ]),
                          };
                        }}
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <input
                        value={wsRegQuery}
                        onChange={(e) => setWsRegQuery(e.target.value)}
                        placeholder="Search by participant, email, phone, workshop, or city..."
                        className="rounded-xl border border-[var(--rca-border-strong)] px-3.5 py-2 text-xs w-full sm:max-w-sm"
                      />
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor="admin-ws-status-filter"
                          className="text-[11px] font-ui uppercase tracking-wider text-[var(--rca-ink-muted)]"
                        >
                          Status:
                        </label>
                        <select
                          id="admin-ws-status-filter"
                          value={wsRegFilter}
                          onChange={(e) =>
                            setWsRegFilter(e.target.value as 'all' | WorkshopRegistrationStatus)
                          }
                          className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
                        >
                          <option value="all">All Statuses</option>
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </div>
                    </div>

                    {filteredWsRegs.length === 0 ? (
                      <p className="py-10 text-center text-sm text-[var(--rca-ink-muted)]">
                        No workshop registrations found.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                          <thead>
                            <tr className="border-b border-[var(--rca-border)] font-ui uppercase tracking-[0.12em] text-[10px] text-[var(--rca-ink-muted)]">
                              <th className="py-3 pr-4">Participant</th>
                              <th className="py-3 pr-4">Workshop &amp; Format</th>
                              <th className="py-3 pr-4">City / Date</th>
                              <th className="py-3 pr-4">Notes</th>
                              <th className="py-3 pr-4">Status</th>
                              <th className="py-3">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[var(--rca-border)]">
                            {filteredWsRegs.map((reg) => {
                              const waHref = buildWhatsAppHref(
                                reg.whatsappNumber,
                                `Hello ${reg.customerName}, thank you for registering for "${reg.eventTitle}" at Richa Chandrawanshi Arts! Here are the confirmation & payment details:`
                              );
                              return (
                                <tr key={reg.id} className="align-top">
                                  <td className="py-3.5 pr-4">
                                    <p className="font-medium text-sm text-[var(--rca-ink)]">
                                      {reg.customerName}
                                    </p>
                                    <p className="text-[var(--rca-ink-muted)]">{reg.email}</p>
                                    <p className="text-[var(--rca-ink-secondary)]">{reg.whatsappNumber}</p>
                                  </td>
                                  <td className="py-3.5 pr-4">
                                    <p className="font-medium text-[var(--rca-ink)]">{reg.eventTitle}</p>
                                    <p className="text-[11px] uppercase font-ui text-[var(--rca-gold-text)]">
                                      {reg.workshopType}
                                    </p>
                                  </td>
                                  <td className="py-3.5 pr-4 text-[var(--rca-ink-secondary)]">
                                    <p>{reg.location || reg.city}</p>
                                    <p className="text-[var(--rca-ink-muted)]">
                                      {reg.preferredDate || reg.eventDate}
                                      {reg.preferredTime ? ` · ${reg.preferredTime}` : ''}
                                    </p>
                                  </td>
                                  <td className="py-3.5 pr-4 max-w-xs text-[var(--rca-ink-secondary)]">
                                    <p>{reg.notes}</p>
                                    {reg.customAnswers && Object.keys(reg.customAnswers).length > 0 && (
                                      <p className="mt-1 text-[11px] text-[var(--rca-gold-text)]">
                                        {Object.entries(reg.customAnswers)
                                          .map(([k, v]) => `${k}: ${v}`)
                                          .join(' | ')}
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-3.5 pr-4">
                                    <select
                                      value={reg.status}
                                      aria-label={`Status for ${reg.customerName}`}
                                      onChange={(e) => {
                                        const nextStatus = e.target
                                          .value as WorkshopRegistrationStatus;
                                        if (nextStatus === reg.status) return;
                                        setConfirmAction({
                                          title: 'Update Workshop Registration Status?',
                                          message: `Change status for "${reg.customerName}" (${reg.eventTitle}) from "${reg.status}" to "${nextStatus}"?`,
                                          confirmLabel: 'Confirm & Save',
                                          onConfirm: async () => {
                                            try {
                                              await postAdmin('workshop-registrations', {
                                                id: reg.id,
                                                status: nextStatus,
                                              });
                                              notify(
                                                `Updated registration for ${reg.customerName}.`
                                              );
                                            } catch (err: unknown) {
                                              setError(
                                                err instanceof Error
                                                  ? err.message
                                                  : 'Unable to update'
                                              );
                                            }
                                          },
                                        });
                                      }}
                                      className="border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                                    >
                                      <option value="new">New</option>
                                      <option value="contacted">Contacted</option>
                                      <option value="confirmed">Confirmed</option>
                                      <option value="cancelled">Cancelled</option>
                                    </select>
                                  </td>
                                  <td className="py-3.5">
                                    <div className="flex flex-wrap gap-1.5">
                                      {reg.linkedOrderRef ? (
                                        <Link
                                          href={`/pay/${reg.linkedOrderRef}`}
                                          target="_blank"
                                          className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
                                        >
                                          <span>{reg.linkedOrderRef}</span>
                                          <ExternalLink className="h-3 w-3" />
                                        </Link>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const matchedEv = data.workshops.events.find(
                                              (ev) => ev.id === reg.eventId || ev.title === reg.eventTitle
                                            );
                                            setConfirmingWorkshop(reg);
                                            const defaultFee = matchedEv?.feeInr ?? 4500;
                                            setWsFeeInr(defaultFee);
                                            setWsDiscountInr(0);
                                            setWsOrderNotes(
                                              `Workshop seat: ${reg.eventTitle} (${reg.city} · ${reg.eventDate}). ${reg.notes || ''}`.trim()
                                            );
                                            setGenerateLinkNow(true);
                                            setInlinePayMethod('razorpay_link');
                                            setInlinePayPurpose('full');
                                            setInlinePayAmount(defaultFee);
                                          }}
                                          className="rca-btn-primary px-2.5 py-1.5 text-[10px]"
                                        >
                                          Create Payment
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEmailAudience('single');
                                          setSingleEmailTarget(reg.email);
                                          setEmailSubject(`Workshop Seat Confirmation · ${reg.eventTitle}`);
                                          setEmailBody(
                                            `Dear ${reg.customerName},\n\nThank you for registering for "${reg.eventTitle}".\n\nPlease reply or message us on WhatsApp to complete your seat confirmation.\n\nWarm regards,\nRicha Chandrawanshi Arts`
                                          );
                                          setTab('email_users');
                                        }}
                                        className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                                      >
                                        <Mail className="h-3 w-3" />
                                        <span>Email</span>
                                      </button>
                                      {waHref && (
                                        <a
                                          href={waHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 border border-[#25D366]/60 bg-[#19281E] text-white px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
                                        >
                                          <MessageCircle className="h-3 w-3" />
                                          <span>WhatsApp</span>
                                        </a>
                                      )}
                                      {canHardDelete && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openDeleteModal({
                                              kind: 'workshop_registration',
                                              record: reg,
                                            })
                                          }
                                          title="Delete workshop registration permanently (Admin only)"
                                          aria-label={`Delete workshop registration for ${reg.customerName}`}
                                          className="inline-flex items-center gap-1 border border-red-500/40 bg-red-500/8 px-2.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-danger)] hover:bg-red-500 hover:text-white transition-colors"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                          <span>Delete</span>
                                        </button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SEPARATE CONTACT MESSAGES SECTION */}
              {tab === 'contact_messages' && (
                <div className="space-y-4">
                  <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          Contact Page Inbox (Also Forwarded to Admin Email)
                        </p>
                        <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                          Contact Messages ({filteredContacts.length})
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFormBuilderTarget('contact');
                            setTab('form_builder');
                          }}
                          className="inline-flex items-center gap-1.5 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)]"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                          <span>Customize Contact Form</span>
                        </button>
                        <ExportButtons
                          compact
                          buildDataset={() => ({
                            filenameBase: `rca-contact-messages-${new Date().toISOString().slice(0, 10)}`,
                            title: 'Contact Messages',
                            subtitle: `Filter: ${contactFilter} (${filteredContacts.length} messages)`,
                            headers: ['Name', 'Email', 'WhatsApp', 'Subject', 'Message', 'Status', 'Received At'],
                            rows: filteredContacts.map((c) => [
                              c.customerName,
                              c.email,
                              c.whatsappNumber,
                              c.subject,
                              c.message,
                              c.status,
                              c.createdAt.slice(0, 16).replace('T', ' '),
                            ]),
                          })}
                        />
                        <select
                          aria-label="Filter contact messages by status"
                          value={contactFilter}
                          onChange={(e) =>
                            setContactFilter(e.target.value as 'all' | ContactMessageStatus)
                          }
                          className="rounded-xl border border-[var(--rca-border-strong)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--rca-ink)]"
                        >
                          <option value="all">All Messages</option>
                          <option value="new">New</option>
                          <option value="replied">Replied</option>
                          <option value="archived">Archived</option>
                        </select>
                      </div>
                    </div>

                    <input
                      value={contactQuery}
                      onChange={(e) => setContactQuery(e.target.value)}
                      placeholder="Search messages by sender, subject, email, or text..."
                      className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs w-full sm:max-w-sm"
                    />

                    {filteredContacts.length === 0 ? (
                      <p className="py-10 text-center text-sm text-[var(--rca-ink-muted)]">
                        No contact messages yet. Messages submitted on /contact appear here and are emailed to the admin address.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--rca-border)] border border-[var(--rca-border)]">
                        {filteredContacts.map((msg) => {
                          const waHref = buildWhatsAppHref(
                            msg.whatsappNumber,
                            `Hello ${msg.customerName}, thank you for your message regarding "${msg.subject}" at Richa Chandrawanshi Arts.`
                          );
                          return (
                            <div
                              key={msg.id}
                              className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4 text-xs"
                            >
                              <div className="space-y-1.5 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={`border px-2.5 py-0.5 font-ui text-[10px] uppercase ${
                                      STATUS_BADGE[msg.status] || STATUS_BADGE.new
                                    }`}
                                  >
                                    {msg.status}
                                  </span>
                                  <span className="text-[var(--rca-ink-muted)]">
                                    {msg.createdAt.slice(0, 16).replace('T', ' ')}
                                  </span>
                                  {msg.emailSent && (
                                    <span className="border border-emerald-500/35 bg-emerald-500/10 text-[var(--rca-success)] px-2 py-0.5 font-ui text-[10px] uppercase">
                                      Emailed to Admin
                                    </span>
                                  )}
                                </div>
                                <h3 className="font-display text-xl text-[var(--rca-ink)]">
                                  {msg.subject}
                                </h3>
                                <p className="text-[var(--rca-ink-secondary)]">
                                  <strong>{msg.customerName}</strong> · {msg.email} · WhatsApp: {msg.whatsappNumber}
                                </p>
                                <p className="text-sm text-[var(--rca-ink)] bg-[var(--rca-canvas-warm)] border border-[var(--rca-border)] p-3 whitespace-pre-line mt-2">
                                  {msg.message}
                                </p>
                                {msg.customAnswers && Object.keys(msg.customAnswers).length > 0 && (
                                  <p className="text-xs text-[var(--rca-gold-text)] mt-1">
                                    Extra Fields:{' '}
                                    {Object.entries(msg.customAnswers)
                                      .map(([k, v]) => `${k}: ${v}`)
                                      .join(' | ')}
                                  </p>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEmailAudience('single');
                                    setSingleEmailTarget(msg.email);
                                    setEmailSubject(`Re: ${msg.subject}`);
                                    setEmailBody(
                                      `Dear ${msg.customerName},\n\nThank you for reaching out to Richa Chandrawanshi Arts regarding "${msg.subject}".\n\n`
                                    );
                                    setTab('email_users');
                                  }}
                                  className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                                >
                                  <Mail className="h-3 w-3" />
                                  <span>Reply Email</span>
                                </button>
                                {waHref && (
                                  <a
                                    href={waHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 border border-[#25D366]/60 bg-[#19281E] text-white px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em]"
                                  >
                                    <MessageCircle className="h-3 w-3" />
                                    <span>WhatsApp</span>
                                  </a>
                                )}
                                <select
                                  value={msg.status}
                                  onChange={(e) => {
                                    const nextStatus = e.target.value as ContactMessageStatus;
                                    if (nextStatus === msg.status) return;
                                    setConfirmAction({
                                      title: 'Update Message Status?',
                                      message: `Change message status for "${msg.customerName}" from "${msg.status}" to "${nextStatus}"?`,
                                      confirmLabel: 'Confirm & Save',
                                      onConfirm: async () => {
                                        try {
                                          await postAdmin('contact-messages', {
                                            id: msg.id,
                                            status: nextStatus,
                                          });
                                          notify('Message status updated.');
                                        } catch (err: unknown) {
                                          setError(
                                            err instanceof Error
                                              ? err.message
                                              : 'Unable to update message status'
                                          );
                                        }
                                      },
                                    });
                                  }}
                                  className="border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                                >
                                  <option value="new">New</option>
                                  <option value="replied">Replied</option>
                                  <option value="archived">Archived</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmAction({
                                      title: 'Delete Contact Message?',
                                      message: `Permanently delete the message from "${msg.customerName}" (${msg.subject})?`,
                                      confirmLabel: 'Yes, Delete Message',
                                      tone: 'danger',
                                      onConfirm: async () => {
                                        try {
                                          await postAdmin(
                                            'contact-messages',
                                            { id: msg.id },
                                            'DELETE'
                                          );
                                          notify(`Deleted message from "${msg.customerName}".`);
                                        } catch (err: unknown) {
                                          setError(
                                            err instanceof Error
                                              ? err.message
                                              : 'Unable to delete contact message'
                                          );
                                        }
                                      },
                                    })
                                  }
                                  aria-label={`Delete message from ${msg.customerName}`}
                                  title="Delete message"
                                  className="border border-red-200 p-1.5 text-[var(--rca-danger)] hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ORDERS & PAYMENTS */}
              {tab === 'orders' && (
                <div className="space-y-5">
                  <div className="flex flex-col lg:flex-row gap-3 justify-between bg-[var(--rca-card)] border border-[var(--rca-border)] p-4">
                    <div className="flex flex-wrap gap-3 flex-1 items-center">
                      <input
                        value={orderQuery}
                        onChange={(e) => setOrderQuery(e.target.value)}
                        placeholder="Search by order number, UTR, or customer..."
                        className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs w-full sm:w-64"
                      />
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value)}
                        className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs"
                      >
                        <option value="active">Active Orders</option>
                        <option value="all">All Statuses</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="advance_paid">Advance Paid</option>
                        <option value="paid">Paid</option>
                        <option value="in_production">In Production</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                      </select>
                      {autoSyncingRazorpay && (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-ui uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                          <RefreshCw className="h-3 w-3 animate-spin" />
                          <span>Checking Razorpay...</span>
                        </span>
                      )}
                    </div>
                    <ExportButtons
                      compact
                      buildDataset={() => ({
                        filenameBase: `rca-orders-${new Date().toISOString().slice(0, 10)}`,
                        title: 'Orders & Payments Ledger',
                        subtitle: `Status Filter: ${orderStatusFilter} (${filteredOrders.length} orders)`,
                        headers: [
                          'Order Ref',
                          'Customer',
                          'WhatsApp',
                          'City',
                          'Total INR',
                          'Paid INR',
                          'Due INR',
                          'Status',
                          'Payment Refs / UTRs',
                          'Created At',
                        ],
                        rows: filteredOrders.map((o) => [
                          o.orderRef,
                          o.customerName,
                          o.whatsappNumber,
                          `${o.city}, ${o.state}`,
                          o.totalInr,
                          o.paidAmountInr,
                          o.outstandingInr,
                          o.status,
                          o.payments
                            .map((p) => p.razorpayPaymentId || p.utrNumber || p.method)
                            .filter(Boolean)
                            .join('; '),
                          o.createdAt.slice(0, 16).replace('T', ' '),
                        ]),
                      })}
                    />
                  </div>

                  {filteredOrders.length === 0 ? (
                    <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-12 text-center text-sm text-[var(--rca-ink-muted)]">
                      No orders found. Confirm a catalogue enquiry to create an order.
                    </div>
                  ) : (
                    filteredOrders.map((order) => {
                      const isWorkshopOrder =
                        Boolean(order.workshopRegistrationId) ||
                        order.items.some(
                          (it) =>
                            it.variantId === 'workshop-seat' ||
                            it.artworkName.toLowerCase().startsWith('workshop:')
                        );
                      const isCatalogueOrder = !isWorkshopOrder && Boolean(order.enquiryId);
                      const sourceLabel = isWorkshopOrder
                        ? 'Workshop Booking'
                        : isCatalogueOrder
                        ? 'Catalogue / Commission'
                        : 'Studio Order';

                      return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4 shadow-xs"
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2.5">
                              <h3 className="font-display text-2xl text-[var(--rca-ink)]">
                                {order.orderRef}
                              </h3>
                              <span className="rounded-full border border-[var(--rca-gold)]/55 bg-[var(--rca-gold-tint)] px-2.5 py-0.5 font-ui text-[10px] font-medium uppercase tracking-[0.12em] text-[var(--rca-gold-text)]">
                                {sourceLabel}
                              </span>
                              <span
                                className={`border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.12em] ${
                                  STATUS_BADGE[order.status] || STATUS_BADGE.confirmed
                                }`}
                              >
                                {order.status.replace(/_/g, ' ')}
                              </span>
                              <Link
                                href={`/pay/${order.orderRef}`}
                                target="_blank"
                                className="inline-flex items-center gap-1 text-xs underline text-[var(--rca-gold-text)]"
                              >
                                <span>/pay/{order.orderRef}</span>
                                <ExternalLink className="h-3 w-3" />
                              </Link>
                            </div>
                            <p className="text-xs text-[var(--rca-ink-secondary)]">
                              <strong>{order.customerName}</strong> · {order.whatsappNumber}
                              {order.customerEmail ? ` · ${order.customerEmail}` : ''} · {order.city}, {order.state}
                            </p>
                            {order.items.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-0.5">
                                {order.items.map((it, idx) => (
                                  <span
                                    key={`${it.artworkId}-${idx}`}
                                    className="rounded-lg border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-2.5 py-1 text-[11px] text-[var(--rca-ink)]"
                                  >
                                    <strong>{it.artworkName}</strong> ({it.sizeInches}) × {it.quantity} — ₹
                                    {it.lineTotalInr.toLocaleString('en-IN')}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <div className="text-right text-xs">
                              <p className="font-medium">
                                Total: ₹{order.totalInr.toLocaleString('en-IN')}
                              </p>
                              <p className="text-[var(--rca-success)]">
                                Paid: ₹{order.paidAmountInr.toLocaleString('en-IN')} · Due: ₹
                                {order.outstandingInr.toLocaleString('en-IN')}
                              </p>
                            </div>
                            <select
                              value={order.status}
                              onChange={(e) => {
                                const nextStatus = e.target.value as OrderStatus;
                                if (nextStatus === order.status) return;
                                setConfirmAction({
                                  title: `Update Order ${order.orderRef}?`,
                                  message: `Change status for ${order.orderRef} (${order.customerName}) from "${order.status}" to "${nextStatus}"?`,
                                  confirmLabel: 'Confirm & Save',
                                  onConfirm: async () => {
                                    try {
                                      await postAdmin(
                                        'orders',
                                        {
                                          orderId: order.id,
                                          status: nextStatus,
                                          orderSnapshot: order,
                                        },
                                        'PATCH'
                                      );
                                      notify(`Updated ${order.orderRef} status.`);
                                    } catch (err: unknown) {
                                      setError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Order status update failed'
                                      );
                                    }
                                  },
                                });
                              }}
                              className="border border-[var(--rca-border-strong)] px-3 py-2 text-xs"
                            >
                              {[
                                'confirmed',
                                'advance_paid',
                                'paid',
                                'in_production',
                                'shipped',
                                'delivered',
                                'cancelled',
                                'refunded',
                              ].map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setPayOrderTarget(order);
                                setPayAmount(order.outstandingInr || order.totalInr);
                                setPayPurpose(order.paidAmountInr > 0 ? 'balance' : 'advance');
                              }}
                              className="rca-btn-primary px-4 py-2 text-xs"
                            >
                              Generate Link / QR
                            </button>
                            {canHardDelete && (
                              <button
                                type="button"
                                onClick={() => openDeleteModal({ kind: 'order', record: order })}
                                title="Delete order permanently (Admin only)"
                                aria-label={`Delete order ${order.orderRef}`}
                                className="inline-flex items-center gap-1 border border-red-500/40 bg-red-500/8 px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-danger)] hover:bg-red-500 hover:text-white transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        </div>

                        <details className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-4 py-3 text-xs">
                          <summary className="cursor-pointer select-none font-ui text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--rca-ink)]">
                            View Full Order &amp; Source Details ({order.items.length} item
                            {order.items.length === 1 ? '' : 's'} · {sourceLabel})
                          </summary>
                          <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-[var(--rca-border)] pt-3 text-[var(--rca-ink-muted)]">
                            <div className="space-y-1">
                              <p className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink)]">
                                Source &amp; Customer
                              </p>
                              <p>
                                Type: <strong className="text-[var(--rca-ink)]">{sourceLabel}</strong>
                              </p>
                              {order.workshopRegistrationId && (
                                <p>Workshop Reg ID: {order.workshopRegistrationId}</p>
                              )}
                              {order.enquiryId && <p>Enquiry ID: {order.enquiryId}</p>}
                              <p>Customer: {order.customerName}</p>
                              <p>Email: {order.customerEmail || '—'}</p>
                              <p>WhatsApp: {order.whatsappNumber || '—'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink)]">
                                Delivery / Event Details
                              </p>
                              <p>{order.deliveryName || order.customerName}</p>
                              <p>{order.deliveryAddress || 'Studio / Workshop / Address not specified'}</p>
                              <p>
                                {[order.city, order.state, order.pincode].filter(Boolean).join(', ') ||
                                  '—'}
                              </p>
                              <p>Phone: {order.deliveryPhone || order.whatsappNumber || '—'}</p>
                              {order.notes && <p className="italic">Notes: {order.notes}</p>}
                            </div>
                            <div className="space-y-1">
                              <p className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink)]">
                                Items &amp; Pricing Breakdown
                              </p>
                              {order.items.map((it, idx) => (
                                <p key={`${order.id}-detail-item-${idx}`}>
                                  • {it.artworkName}
                                  {it.themeName ? ` (${it.themeName})` : ''} — {it.sizeInches} ×{' '}
                                  {it.quantity}
                                  {it.lineTotalInr > 0
                                    ? ` · ₹${it.lineTotalInr.toLocaleString('en-IN')}`
                                    : ''}
                                </p>
                              ))}
                              <p className="pt-1 border-t border-[var(--rca-border)]">
                                Subtotal: ₹{(order.subtotalInr ?? order.totalInr).toLocaleString('en-IN')} ·
                                Shipping: ₹{(order.shippingInr ?? 0).toLocaleString('en-IN')} · Discount: ₹
                                {(order.discountInr ?? 0).toLocaleString('en-IN')}
                              </p>
                              <p className="font-medium text-[var(--rca-ink)]">
                                Total: ₹{order.totalInr.toLocaleString('en-IN')} · Paid: ₹
                                {order.paidAmountInr.toLocaleString('en-IN')} · Balance: ₹
                                {order.outstandingInr.toLocaleString('en-IN')}
                              </p>
                            </div>
                          </div>
                        </details>

                        {order.payments.length > 0 && (
                          <div className="divide-y divide-[var(--rca-border)] border border-[var(--rca-border)]">
                            {order.payments.map((p) => {
                              const utrClean = (p.utrNumber || '').trim().toUpperCase();
                              const isDupUtr = Boolean(utrClean && (allUtrCounts.get(utrClean) || 0) > 1);
                              const timeMatch =
                                p.status === 'manual_review'
                                  ? computeTimeMatchSummary(p.transactionTime, p.createdAt)
                                  : null;

                              return (
                                <div key={p.id} className="p-3.5 space-y-2.5 text-xs">
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div>
                                      <span className="font-medium">
                                        ₹{p.amountInr.toLocaleString('en-IN')} ({p.purpose})
                                      </span>{' '}
                                      · {p.method.replace(/_/g, ' ')} ·{' '}
                                      <span
                                        className={`inline-block border px-2 py-0.5 text-[10px] uppercase font-ui ${
                                          STATUS_BADGE[p.status] || STATUS_BADGE.draft
                                        }`}
                                      >
                                        {p.status.replace(/_/g, ' ')}
                                      </span>
                                      {p.utrNumber && (
                                        <span className="ml-1.5 font-mono text-[11px] bg-[var(--rca-surface-muted)] px-1.5 py-0.5">
                                          UTR: {p.utrNumber}
                                        </span>
                                      )}
                                      {p.transactionTime && (
                                        <span className="ml-1.5 text-[11px] text-[var(--rca-ink-secondary)]">
                                          · Paid @ {p.transactionTime.replace('T', ' ')}
                                        </span>
                                      )}
                                      {p.manuallyVerified && (
                                        <span className="ml-1.5 text-[var(--rca-success)] font-medium">
                                          · Verified{p.verificationNote ? ` (${p.verificationNote})` : ''}
                                        </span>
                                      )}
                                      {p.rejectedReason && (
                                        <span className="ml-1.5 text-[var(--rca-danger)]">
                                          · Rejected: {p.rejectedReason}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-3">
                                      {p.screenshotUrl && (
                                        <a
                                          href={p.screenshotUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="underline text-[var(--rca-ink-secondary)]"
                                        >
                                          View Receipt
                                        </a>
                                      )}
                                      {p.razorpayShortUrl && (
                                        <a
                                          href={p.razorpayShortUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="underline"
                                        >
                                          Open Link
                                        </a>
                                      )}
                                      {(p.method === 'razorpay_link' ||
                                        p.method === 'razorpay_qr' ||
                                        p.method === 'both') &&
                                        p.status === 'pending' && (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              const headers = await getAuthHeaders();
                                              const res = await fetch('/api/payments/verify', {
                                                method: 'POST',
                                                headers: { 'Content-Type': 'application/json', ...headers },
                                                body: JSON.stringify({
                                                  orderId: order.id,
                                                  paymentId: p.id,
                                                  orderSnapshot: order,
                                                }),
                                              });
                                              const json = (await res.json()) as {
                                                verified?: boolean;
                                                remoteStatus?: string;
                                              };
                                              await loadSections(['orders'], true);
                                              notify(
                                                json.verified
                                                  ? `Payment automatically verified for ${order.orderRef}.`
                                                  : `Razorpay status: ${json.remoteStatus || 'pending'}`
                                              );
                                            }}
                                            className="border border-[var(--rca-gold)] px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.12em]"
                                          >
                                            Verify Razorpay
                                          </button>
                                        )}
                                    </div>
                                  </div>

                                  {/* Transaction ID + Timestamp Match Verification Panel */}
                                  {p.status === 'manual_review' && (
                                    <div className="border border-amber-500/40 bg-[var(--rca-gold-tint)]/45 p-3.5 space-y-3">
                                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-2.5">
                                          <p className="font-ui text-[9px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                                            Submitted Transaction ID / UTR
                                          </p>
                                          <p className="mt-0.5 font-mono text-sm font-semibold text-[var(--rca-ink)]">
                                            {p.utrNumber || '—'}
                                          </p>
                                          {p.payerUpiId && (
                                            <p className="text-[10px] text-[var(--rca-ink-muted)] mt-0.5">
                                              From: {p.payerUpiId}
                                            </p>
                                          )}
                                        </div>

                                        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-2.5">
                                          <p className="font-ui text-[9px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                                            Customer Payment Time
                                          </p>
                                          <p className="mt-0.5 font-medium text-[var(--rca-ink)] inline-flex items-center gap-1">
                                            <Clock className="h-3 w-3 text-[var(--rca-gold-text)]" />
                                            <span>
                                              {p.transactionTime
                                                ? p.transactionTime.replace('T', ' ')
                                                : 'Not provided'}
                                            </span>
                                          </p>
                                          <p className="text-[10px] text-[var(--rca-ink-muted)] mt-0.5">
                                            Submitted: {p.createdAt.slice(0, 16).replace('T', ' ')} UTC
                                          </p>
                                        </div>

                                        <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-2.5 flex flex-col justify-center">
                                          <p className="font-ui text-[9px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                                            Auto Time-Window Check
                                          </p>
                                          <p
                                            className={`mt-0.5 text-[11px] font-medium ${
                                              timeMatch?.tone === 'good'
                                                ? 'text-[var(--rca-success)]'
                                                : timeMatch?.tone === 'warn'
                                                ? 'text-amber-600'
                                                : 'text-[var(--rca-ink)]'
                                            }`}
                                          >
                                            {timeMatch?.label}
                                          </p>
                                          {isDupUtr && (
                                            <p className="mt-1 inline-flex items-center gap-1 text-[10px] text-[var(--rca-danger)] font-medium">
                                              <AlertTriangle className="h-3 w-3" />
                                              <span>Duplicate UTR detected in another entry!</span>
                                            </p>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                        <input
                                          value={verifyNotesMap[p.id] || ''}
                                          onChange={(e) =>
                                            setVerifyNotesMap((prev) => ({
                                              ...prev,
                                              [p.id]: e.target.value,
                                            }))
                                          }
                                          placeholder="Bank / UPI match note (e.g. Matched HDFC stmt @ 14:22)"
                                          className="flex-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5 text-xs"
                                        />
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmAction({
                                              title: `Verify & Approve Payment for ${order.orderRef}?`,
                                              message: `Confirm ₹${p.amountInr.toLocaleString('en-IN')} (UTR: ${p.utrNumber || '—'}) as received and send payment receipt email?`,
                                              confirmLabel: 'Yes, Verify Payment',
                                              onConfirm: async () => {
                                                try {
                                                  await postAdmin('payments-approve', {
                                                    orderId: order.id,
                                                    paymentId: p.id,
                                                    verificationNote: verifyNotesMap[p.id] || '',
                                                    orderSnapshot: order,
                                                  });
                                                  notify(
                                                    `Verified & approved payment for ${order.orderRef}.`
                                                  );
                                                } catch (err: unknown) {
                                                  setError(
                                                    err instanceof Error
                                                      ? err.message
                                                      : 'Approval failed'
                                                  );
                                                }
                                              },
                                            })
                                          }
                                          className="inline-flex items-center justify-center gap-1 border border-[#1F6E4A] bg-[#1F6E4A] px-3.5 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-white"
                                        >
                                          <Check className="h-3 w-3" />
                                          <span>Match &amp; Verify</span>
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setConfirmAction({
                                              title: `Reject Payment for ${order.orderRef}?`,
                                              message: `Mark ₹${p.amountInr.toLocaleString('en-IN')} (UTR: ${p.utrNumber || '—'}) as mismatch/rejected?`,
                                              confirmLabel: 'Yes, Reject Payment',
                                              tone: 'danger',
                                              onConfirm: async () => {
                                                try {
                                                  await postAdmin('payments-reject', {
                                                    orderId: order.id,
                                                    paymentId: p.id,
                                                    rejectedReason:
                                                      verifyNotesMap[p.id] ||
                                                      'Transaction ID & time did not match bank credit',
                                                    orderSnapshot: order,
                                                  });
                                                  notify(`Marked mismatch for ${order.orderRef}.`);
                                                } catch (err: unknown) {
                                                  setError(
                                                    err instanceof Error
                                                      ? err.message
                                                      : 'Reject failed'
                                                  );
                                                }
                                              },
                                            })
                                          }
                                          className="inline-flex items-center justify-center gap-1 border border-red-400 px-3 py-1.5 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-danger)]"
                                        >
                                          <XCircle className="h-3 w-3" />
                                          <span>Reject</span>
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* CATALOGUE, TYPES, SERIES, INSTALLATIONS/BESPOKE & SIZES */}
              {tab === 'catalogue' && (
                <AdminCatalogueSection
                  groups={data.catalogue.groups}
                  themes={data.catalogue.themes}
                  subtypes={data.catalogue.subtypes || []}
                  artworks={data.catalogue.artworks}
                  customCategories={data.catalogue.customCategories || []}
                  sizes={data.catalogue.sizes}
                  mediaAssets={data.mediaAssets || []}
                  loadingSubTab={loadingSubTab}
                  onSubTabChange={(sub) => {
                    setCatalogueSubTab(sub);
                    void loadCatalogueParts(cataloguePartsForSubTab(sub), false);
                    if (sub === 'custom_categories') {
                      void loadSections(['settings'], false);
                    }
                  }}
                  onEnsureParts={(parts) => {
                    void loadCatalogueParts(parts, false);
                  }}
                  onEnsureMediaLoaded={() => {
                    void loadSections(['media-assets'], false);
                  }}
                  getAuthHeaders={getAuthHeaders}
                  uploadMedia={uploadViaGoogleDriveApi}
                  onDeleteMedia={deleteMediaViaGoogleDriveApi}
                  onSizesChange={(nextSizes) =>
                    setData({ ...data, catalogue: { ...data.catalogue, sizes: nextSizes } })
                  }
                  onSaveSizes={async (nextSizes) => {
                    await postAdmin('catalogue', { kind: 'sizes', data: nextSizes });
                  }}
                  onSaveArtwork={async (art) => {
                    await postAdmin('catalogue', { kind: 'artwork', data: art });
                  }}
                  onDeleteArtwork={async (id) => {
                    await postAdmin('catalogue', { kind: 'artwork', id }, 'DELETE');
                  }}
                  onSaveGroup={async (group) => {
                    await postAdmin('catalogue', { kind: 'group', data: group });
                  }}
                  onDeleteGroup={async (id) => {
                    await postAdmin('catalogue', { kind: 'group', id }, 'DELETE');
                  }}
                  onSaveTheme={async (theme) => {
                    await postAdmin('catalogue', { kind: 'theme', data: theme });
                  }}
                  onDeleteTheme={async (id) => {
                    await postAdmin('catalogue', { kind: 'theme', id }, 'DELETE');
                  }}
                  onSaveCustomCategory={async (cat) => {
                    await postAdmin('catalogue', { kind: 'custom_category', data: cat });
                  }}
                  onDeleteCustomCategory={async (id) => {
                    await postAdmin('catalogue', { kind: 'custom_category', id }, 'DELETE');
                  }}
                  useHardcodedCustomArtworks={data.useHardcodedCustomArtworks === true}
                  onToggleHardcodedCustomArtworks={(enabled) =>
                    handleToggleSettingFlag(
                      'useHardcodedCustomArtworks',
                      enabled,
                      'Custom Artworks & Commissions'
                    )
                  }
                  useHardcodedCatalogue={data.useHardcodedCatalogue === true}
                  onToggleHardcodedCatalogue={(enabled) =>
                    handleToggleSettingFlag(
                      'useHardcodedCatalogue',
                      enabled,
                      'Catalogue'
                    )
                  }
                  onSaveSubtype={async (sub) => {
                    await postAdmin('catalogue', { kind: 'subtype', data: sub });
                  }}
                  onDeleteSubtype={async (id) => {
                    await postAdmin('catalogue', { kind: 'subtype', id }, 'DELETE');
                  }}
                  onNotify={notify}
                  onError={setError}
                  onRequestConfirm={(opts) => setConfirmAction(opts)}
                />
              )}

              {/* JOURNALS (Create/Edit/Delete + Multi-Photo/Video + Hardcoded/Firebase Copy Toggle) */}
              {tab === 'journal' && (
                <AdminJournalSection
                  posts={data.journal}
                  mediaAssets={data.mediaAssets || []}
                  siteSettings={data.siteSettings}
                  useHardcodedJournalCopy={data.useHardcodedJournalCopy !== false}
                  onToggleHardcodedJournalCopy={(enabled) =>
                    handleToggleSettingFlag(
                      'useHardcodedJournalCopy',
                      enabled,
                      'Journal Surrounding Copy'
                    )
                  }
                  onUpdateSiteSettings={(next) => {
                    setData((prev) => (prev ? { ...prev, siteSettings: next } : prev));
                    setSettingsDirty(true);
                  }}
                  onSaveJournalCopy={(next) =>
                    handleSaveSectionPatch(
                      {
                        journalEyebrow: next.journalEyebrow,
                        journalTitle: next.journalTitle,
                        journalPageEyebrow: next.journalPageEyebrow,
                        journalPageTitle: next.journalPageTitle,
                        journalPageSubtitle: next.journalPageSubtitle,
                        journalPreviewIds: next.journalPreviewIds,
                      },
                      'Journal surrounding copy saved to Firestore.'
                    )
                  }
                  onSubTabChange={(sub: JournalSubTab) => {
                    if (sub === 'copy') {
                      void loadSections(['settings'], false);
                    }
                  }}
                  onEnsureMediaLoaded={() => {
                    void loadSections(['media-assets'], false);
                  }}
                  loadingCopySettings={fetching && !loadedSectionsRef.current.has('settings')}
                  savingCopySettings={savingSettings}
                  getAuthHeaders={getAuthHeaders}
                  uploadMedia={uploadViaGoogleDriveApi}
                  onDeleteMedia={deleteMediaViaGoogleDriveApi}
                  onSavePost={async (post) => {
                    await postAdmin('journal', { data: post });
                  }}
                  onDeletePost={async (id) => {
                    await postAdmin('journal', { id }, 'DELETE');
                  }}
                  onNotify={notify}
                  onError={setError}
                  onRequestConfirm={(opts) => setConfirmAction(opts)}
                />
              )}

              {/* WORKSHOP EVENTS, CITIES, TIERS, OFFERS & FAQS */}
              {tab === 'workshops' && (
                <AdminWorkshopsSection
                  config={data.workshops.config || SEED_WORKSHOP_CONFIG}
                  cities={data.workshops.cities || []}
                  events={data.workshops.events || []}
                  registrations={data.workshopRegistrations || []}
                  mediaAssets={data.mediaAssets || []}
                  loadingSubTab={loadingSubTab}
                  onSubTabChange={(sub) => {
                    setWorkshopsSubTab(sub);
                    const parts: WorkshopSubTab[] = sub === 'events' ? ['events', 'cities'] : [sub];
                    void loadWorkshopParts(parts, false);
                  }}
                  onEnsureMediaLoaded={() => {
                    void loadSections(['media-assets'], false);
                  }}
                  uploadMedia={uploadViaGoogleDriveApi}
                  onDeleteMedia={deleteMediaViaGoogleDriveApi}
                  onUpdateConfig={(nextConfig) =>
                    setData({
                      ...data,
                      workshops: { ...data.workshops, config: nextConfig },
                    })
                  }
                  onSaveConfig={async (nextConfig) => {
                    await postAdmin('workshops', { kind: 'config', data: nextConfig });
                  }}
                  onSaveEvent={async (ev) => {
                    await postAdmin('workshops', { kind: 'event', data: ev });
                  }}
                  onDeleteEvent={async (id) => {
                    await postAdmin('workshops', { id }, 'DELETE');
                  }}
                  onSaveCity={async (city) => {
                    await postAdmin('workshops', { kind: 'city', data: city });
                  }}
                  onDeleteCity={async (id) => {
                    await postAdmin('workshops', { kind: 'city', id }, 'DELETE');
                  }}
                  onOpenRegistrationsForEvent={(eventId) => {
                    setWsRegEventFilter(eventId);
                    setTab('workshop_registrations');
                  }}
                  notify={notify}
                  setError={(m) => setError(m)}
                  onRequestConfirm={(opts) => setConfirmAction(opts)}
                />
              )}

              {/* RUNTIME FORM BUILDER (WORKSHOP, ENQUIRY, CONTACT FORMS) */}
              {tab === 'form_builder' && (
                <AdminFormBuilderSection
                  key={formBuilderTarget}
                  initialTarget={formBuilderTarget}
                  siteSettings={data.siteSettings}
                  useDefaultSettingsRule={data.useDefaultSettingsRule !== false}
                  onToggleDefaultRule={handleToggleDefaultRule}
                  saving={savingSettings}
                  onSaveSettings={handleSaveSettings}
                />
              )}

              {/* USERS & OUTREACH (Signed-In Users List + Email + WhatsApp Buttons) */}
              {tab === 'users' && (
                <AdminUsersOutreachSection
                  users={data.users || []}
                  selectedUserEmails={selectedUserEmails}
                  onSelectedUserEmailsChange={setSelectedUserEmails}
                  onOpenEmailSingle={(email) => {
                    setEmailAudience('single');
                    setSingleEmailTarget(email);
                    setTab('email_users');
                  }}
                  onOpenEmailSelected={() => {
                    setEmailAudience('selected');
                    setTab('email_users');
                  }}
                  onOpenEmailAll={() => {
                    setEmailAudience('all_users');
                    setTab('email_users');
                  }}
                  onToggleAdmin={async (uid, nextIsAdmin) => {
                    await postAdmin('roles', { uid, isAdmin: nextIsAdmin });
                  }}
                  onGrantAdminByEmail={async (email, nextIsAdmin) => {
                    await postAdmin('roles', { email, isAdmin: nextIsAdmin });
                  }}
                  onNotify={notify}
                  onError={setError}
                />
              )}

              {/* EMAIL COMPOSER (Single, Selected Users, All Signed-In Users — NO Subscribers) */}
              {tab === 'email_users' && (
                <div className="space-y-6">
                  <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          Direct Email Outreach
                        </p>
                        <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                          Compose &amp; Send Email
                        </h2>
                      </div>
                      <span
                        className={`inline-flex items-center border px-3 py-1 font-ui text-[10px] uppercase tracking-[0.14em] ${
                          data.integrations?.mailer ? STATUS_BADGE.live : STATUS_BADGE.manual_review
                        }`}
                      >
                        {data.integrations?.mailer
                          ? 'SMTP Mailer Ready'
                          : 'Use Mail App or set SMTP in .env.local'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)] mr-1">
                        Templates:
                      </span>
                      {[
                        {
                          label: 'Collection Preview',
                          subject: 'New Resin Artworks · Richa Chandrawanshi Arts',
                          body: 'Dear Collector,\n\nWe are delighted to share our newest handcrafted resin and mixed-media artworks.\n\nReply to this email or write on WhatsApp to reserve your preferred dimensions.\n\nWarm regards,\nRicha Chandrawanshi Arts',
                        },
                        {
                          label: 'Workshop Invite',
                          subject: 'Upcoming Resin & Mixed-Media Workshop · Limited Seats',
                          body: 'Dear Collector,\n\nRegistrations are open for our upcoming hands-on resin workshop cohort.\n\nVisit our Workshops page to reserve your seat.\n\nWarm regards,\nRicha Chandrawanshi Arts',
                        },
                        {
                          label: 'Order Follow-up',
                          subject: 'Update on Your Commission / Enquiry',
                          body: 'Dear Collector,\n\nThank you for connecting with Richa Chandrawanshi Arts. We have reviewed your enquiry and would love to assist with dimensions, finish, and shipping timelines.\n\nWarm regards,\nRicha Chandrawanshi Arts',
                        },
                      ].map((tpl) => (
                        <button
                          key={tpl.label}
                          type="button"
                          onClick={() => {
                            setEmailSubject(tpl.subject);
                            setEmailBody(tpl.body);
                          }}
                          className="border border-[var(--rca-border-strong)] bg-[var(--rca-canvas-warm)] px-3 py-1 font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-ink)] hover:border-[var(--rca-gold)]"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Recipients
                        </label>
                        <select
                          value={emailAudience}
                          onChange={(e) =>
                            setEmailAudience(e.target.value as 'single' | 'all_users' | 'selected')
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
                        >
                          <option value="single">Single Recipient Email</option>
                          <option value="selected">
                            Selected Users ({selectedUserEmails.length} checked)
                          </option>
                          <option value="all_users">
                            All Signed-In Users ({data.users?.length || 0})
                          </option>
                        </select>
                      </div>

                      {emailAudience === 'single' && (
                        <div>
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Recipient Email *
                          </label>
                          <input
                            type="email"
                            value={singleEmailTarget}
                            onChange={(e) => setSingleEmailTarget(e.target.value)}
                            placeholder="collector@example.com"
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
                          />
                        </div>
                      )}
                    </div>

                    {emailAudience === 'selected' && data.users && (
                      <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 space-y-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                            {selectedUserEmails.length} of {data.users.length} user(s) selected
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedUserEmails(
                                  Array.from(new Set(data.users!.map((u) => u.email).filter(Boolean)))
                                )
                              }
                              className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.12em]"
                            >
                              Select All
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedUserEmails([])}
                              className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1 font-ui text-[10px] uppercase tracking-[0.12em]"
                            >
                              Clear
                            </button>
                          </div>
                        </div>
                        <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {data.users.map((u) => (
                            <label
                              key={u.uid}
                              className="flex items-center gap-2 border border-[var(--rca-border)] bg-[var(--rca-card)] px-2.5 py-1.5 cursor-pointer"
                            >
                              <input
                                type="checkbox"
                                checked={selectedUserEmails.includes(u.email)}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSelectedUserEmails((prev) =>
                                      Array.from(new Set([...prev, u.email]))
                                    );
                                  } else {
                                    setSelectedUserEmails((prev) => prev.filter((x) => x !== u.email));
                                  }
                                }}
                              />
                              <span className="truncate">
                                {u.displayName} ({u.email})
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Subject *
                        </label>
                        <input
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          placeholder="Email subject..."
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Message Body *
                        </label>
                        <textarea
                          rows={5}
                          value={emailBody}
                          onChange={(e) => setEmailBody(e.target.value)}
                          placeholder="Write your email message..."
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          disabled={sendingEmail}
                          onClick={async () => {
                            setSendingEmail(true);
                            try {
                              const res = (await postAdmin('send-email', {
                                recipients: activeEmailRecipients,
                                subject: emailSubject,
                                message: emailBody,
                              })) as {
                                sentCount?: number;
                                failedCount?: number;
                                status?: string;
                                error?: string;
                              };
                              if ((res.sentCount || 0) === 0) {
                                setError(
                                  res.error ||
                                    (res.status === 'skipped_mailer_not_configured'
                                      ? 'SMTP_USER / SMTP_PASS are not configured. You can use the "Open in Mail App" button next to Send.'
                                      : `Email send failed (${res.status || 'unknown_error'}).`)
                                );
                              } else if ((res.failedCount || 0) > 0) {
                                notify(
                                  `Email sent to ${res.sentCount} recipient(s), ${res.failedCount} failed.`
                                );
                              } else {
                                notify(`Email sent to ${res.sentCount || 0} recipient(s).`);
                                setEmailSubject('');
                                setEmailBody('');
                              }
                            } catch (err: unknown) {
                              setError(err instanceof Error ? err.message : 'Email send failed');
                            } finally {
                              setSendingEmail(false);
                            }
                          }}
                          className="rca-btn-primary px-6 py-3 text-xs"
                        >
                          {sendingEmail ? 'Sending...' : 'Send via Server Mailer'}
                        </button>

                        {mailtoHref && (
                          <a
                            href={mailtoHref}
                            className="rca-btn-secondary px-5 py-3 text-xs"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            <span>Open in Mail App</span>
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* BRANDING, DRIVE, HERO & REELS */}
              {tab === 'hero_reels' && (
                <div className="space-y-6">
                  {/* Lazy Sub-Navigation inside Branding, Cloud, About & Reels */}
                  <div className="flex flex-wrap gap-2 border-b border-[var(--rca-border)] pb-3">
                    {(
                      [
                        ['about', 'About & Artist Profile'],
                        ['reels', `Reels (${data.siteSettings.reels.length})`],
                        ['branding', 'Branding & Contact Copy'],
                        ['partners', `Partners & Logos (${(data.siteSettings.brandLogos || []).length})`],
                        ['hero', 'Hero Video & Copy'],
                        ['visualizer', 'Spatial Visualizer'],
                        ['cloud_vault', 'Cloud Media Vault'],
                      ] as const
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setHeroReelsSubTab(id)}
                        className={`border px-3.5 py-2 font-ui text-[11px] uppercase tracking-[0.12em] transition-colors ${
                          heroReelsSubTab === id
                            ? 'border-[var(--rca-cta-border)] bg-[var(--rca-cta-bg)] text-[var(--rca-cta-text)] font-medium'
                            : 'border-[var(--rca-border)] bg-[var(--rca-card)] text-[var(--rca-ink-secondary)] hover:border-[var(--rca-gold)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  {heroReelsSubTab === 'cloud_vault' && (
                    <AdminGoogleDriveBar
                      serverDriveReady={Boolean(data.integrations?.googleDrive)}
                      mediaAssets={data.mediaAssets || []}
                      onUploadMedia={uploadViaGoogleDriveApi}
                      onDeleteMedia={deleteMediaViaGoogleDriveApi}
                      onNotify={notify}
                      onError={(m) => setError(m)}
                      onRefresh={() => loadSections(['media-assets'], true)}
                    />
                  )}

                  {heroReelsSubTab === 'branding' && (
                    <>
                  {/* Default Rule Toggle Banner for Branding / Logo / Description / Hero / Forms */}
                  <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                          {data.useDefaultSettingsRule !== false ? 'Hardcoded ON · 0 DB Reads' : 'Firebase Mode Active'}
                        </span>
                        <p className="font-display text-xl text-[var(--rca-ink)]">
                          Branding, Hero, Visualizer &amp; Contact Source
                        </p>
                      </div>
                      <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                        {data.useDefaultSettingsRule !== false
                          ? 'Hardcoded Mode ON: Logo, Brand Copy, Hero, and Contact use built-in defaults. Your saved Firestore fields below remain preserved; turn OFF anytime to use them.'
                          : 'Firebase Mode ON: Website renders your saved Firestore Branding, Contact & Footer copy. About, Hero, Reels, Visualizer, and Journal copy each have their own separate toggles.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={data.useDefaultSettingsRule !== false}
                        onClick={() => handleToggleDefaultRule(data.useDefaultSettingsRule === false)}
                        className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                          data.useDefaultSettingsRule !== false
                            ? 'border-emerald-600 bg-emerald-600'
                            : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            data.useDefaultSettingsRule !== false ? 'translate-x-7' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                        {data.useDefaultSettingsRule !== false ? 'Hardcoded' : 'Firebase'}
                      </span>
                    </div>
                  </div>

                  <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          Branding &amp; Website Copy
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                          Logo, Brand Name &amp; Contact Info
                        </h2>
                      </div>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleSaveSectionPatch(
                            {
                              brandName: data.siteSettings.brandName,
                              brandTagline: data.siteSettings.brandTagline,
                              brandLogoUrl: data.siteSettings.brandLogoUrl,
                              announcementBarText: data.siteSettings.announcementBarText,
                              ethosQuote: data.siteSettings.ethosQuote,
                              contact: data.siteSettings.contact,
                            },
                            'Branding & Contact settings saved to Firestore.'
                          )
                        }
                        className="rca-btn-primary px-6 py-2.5 text-xs disabled:opacity-60"
                      >
                        {savingSettings ? 'Saving...' : 'Save Site Settings'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Brand Name
                        </label>
                        <input
                          value={data.siteSettings.brandName}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: { ...data.siteSettings, brandName: e.target.value },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Brand Tagline
                        </label>
                        <input
                          value={data.siteSettings.brandTagline}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: { ...data.siteSettings, brandTagline: e.target.value },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Brand Logo Image
                        </label>
                        <div className="flex gap-2">
                          <input
                            value={data.siteSettings.brandLogoUrl || ''}
                            placeholder="Optional logo URL"
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  brandLogoUrl: e.target.value || null,
                                },
                              })
                            }
                            className="flex-1 border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => setCloudPickerField({ kind: 'brandLogo' })}
                            className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2.5 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                          >
                            <Cloud className="h-3.5 w-3.5" />
                            <span>Cloud</span>
                          </button>
                          <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>Upload</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setUploadingMedia(true);
                                try {
                                  const res = await uploadViaGoogleDriveApi(f, 'catalogue');
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, brandLogoUrl: res.url },
                                  });
                                  setLiveBranding((prev) => ({
                                    ...prev,
                                    brandLogoUrl: res.url,
                                  }));
                                  notify('Logo uploaded. Click Save Site Settings.');
                                } finally {
                                  setUploadingMedia(false);
                                }
                              }}
                            />
                          </label>
                        </div>
                        {(() => {
                          const previewLogo = resolveBrandLogo(data.siteSettings.brandLogoUrl);
                          return (
                            <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-[var(--rca-border)] bg-[#111111] px-3 py-2">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                key={`brand-preview-${previewLogo.darkSrc}`}
                                src={previewLogo.darkSrc}
                                alt="Active logo preview"
                                className="h-9 w-auto max-w-[160px] object-contain"
                              />
                              {previewLogo.isCustom && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setData({
                                      ...data,
                                      siteSettings: {
                                        ...data.siteSettings,
                                        brandLogoUrl: '/images/rca-logo-light.png',
                                      },
                                    });
                                    setLiveBranding((prev) => ({
                                      ...prev,
                                      brandLogoUrl: '/images/rca-logo-light.png',
                                    }));
                                  }}
                                  className="text-[10px] font-ui uppercase tracking-[0.12em] text-[#DFC072] underline hover:text-white"
                                >
                                  Reset Default
                                </button>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      <div className="md:col-span-2">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Top Announcement Bar
                        </label>
                        <input
                          value={data.siteSettings.announcementBarText}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                announcementBarText: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          WhatsApp Number (digits with 91)
                        </label>
                        <input
                          value={data.siteSettings.contact.whatsappNumber}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: {
                                  ...data.siteSettings.contact,
                                  whatsappNumber: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Philosophy Quote
                        </label>
                        <input
                          value={data.siteSettings.ethosQuote}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: { ...data.siteSettings, ethosQuote: e.target.value },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Contact Email (receives contact messages)
                        </label>
                        <input
                          value={data.siteSettings.contact.email}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: { ...data.siteSettings.contact, email: e.target.value },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>

                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          WhatsApp Display Number
                        </label>
                        <input
                          value={data.siteSettings.contact.whatsappDisplay}
                          placeholder="+91 86606 93683"
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: {
                                  ...data.siteSettings.contact,
                                  whatsappDisplay: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Instagram URL
                        </label>
                        <input
                          value={data.siteSettings.contact.instagramUrl}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: {
                                  ...data.siteSettings.contact,
                                  instagramUrl: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Facebook URL
                        </label>
                        <input
                          value={data.siteSettings.contact.facebookUrl || ''}
                          placeholder="https://www.facebook.com/..."
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: {
                                  ...data.siteSettings.contact,
                                  facebookUrl: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>

                      <div className="md:col-span-3">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Studio Address
                        </label>
                        <textarea
                          rows={2}
                          value={data.siteSettings.contact.studioAddress || ''}
                          placeholder="Mahadev Stationary, 1st Floor, Banjara Layout Main Road, Horamavu Agara, Horamavu, Bengaluru, Karnataka – 560113, India."
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                contact: {
                                  ...data.siteSettings.contact,
                                  studioAddress: e.target.value,
                                },
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                    </div>
                  </section>
                    </>
                  )}

                  {/* Runtime Admin / Artist Profile & About Page (Separate Hardcoded/Firebase Toggle) */}
                  {heroReelsSubTab === 'about' && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                              {data.useHardcodedAbout !== false
                                ? 'Hardcoded About ON · 0 DB Reads'
                                : 'Firebase About Active'}
                            </span>
                            <p className="font-display text-xl text-[var(--rca-ink)]">
                              About Page &amp; Homepage Artist Spotlight Source
                            </p>
                          </div>
                          <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                            {data.useHardcodedAbout !== false
                              ? 'Hardcoded Mode is ON: /about page and Homepage Artist Spotlight use built-in defaults. Your saved Firestore About form data below is preserved and will not change.'
                              : 'Firebase Mode is ON: /about page and Homepage Artist Spotlight load from your saved Firestore About data below.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={data.useHardcodedAbout !== false}
                            onClick={() =>
                              handleToggleSettingFlag(
                                'useHardcodedAbout',
                                data.useHardcodedAbout === false,
                                'About Section'
                              )
                            }
                            className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                              data.useHardcodedAbout !== false
                                ? 'border-emerald-600 bg-emerald-600'
                                : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                data.useHardcodedAbout !== false ? 'translate-x-7' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                            {data.useHardcodedAbout !== false ? 'Hardcoded' : 'Firebase'}
                          </span>
                        </div>
                      </div>

                  <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          Runtime Profile &amp; /about Page (Firestore Form)
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                          Admin Name, Photo &amp; Artist Bio
                        </h2>
                      </div>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleSaveSectionPatch(
                            { about: data.siteSettings.about },
                            'About & Artist profile saved to Firestore.'
                          )
                        }
                        className="rca-btn-primary px-6 py-2.5 text-xs shrink-0"
                      >
                        {savingSettings ? 'Saving...' : 'Save About to Firestore'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start text-xs">
                      <div className="lg:col-span-4 space-y-3">
                        <div className="relative aspect-[4/5] max-w-[240px] border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-2 overflow-hidden">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={data.siteSettings.about.adminPhotoUrl || '/images/gallery-bespoke.svg'}
                            alt={data.siteSettings.about.adminName || 'Admin Photo'}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex gap-2">
                          <input
                            value={data.siteSettings.about.adminPhotoUrl || ''}
                            placeholder="Photo URL (Drive / HTTPS)"
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    adminPhotoUrl: e.target.value,
                                  },
                                },
                              })
                            }
                            className="flex-1 min-w-0 border border-[var(--rca-border-strong)] px-2.5 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => setCloudPickerField({ kind: 'artistPhoto' })}
                            className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2.5 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                          >
                            <Cloud className="h-3.5 w-3.5" />
                            <span>Cloud</span>
                          </button>
                          <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-3 py-2 cursor-pointer shrink-0 hover:border-[var(--rca-gold)]">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingMedia ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setUploadingMedia(true);
                                try {
                                  const res = await uploadViaGoogleDriveApi(f, 'catalogue');
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      about: {
                                        ...data.siteSettings.about,
                                        adminPhotoUrl: res.url,
                                      },
                                    },
                                  });
                                  notify('Admin photo uploaded. Click Save Admin Profile.');
                                } catch (err: unknown) {
                                  setError(err instanceof Error ? err.message : 'Photo upload failed');
                                } finally {
                                  setUploadingMedia(false);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>

                      <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Admin / Artist Name
                          </label>
                          <input
                            value={data.siteSettings.about.adminName || ''}
                            placeholder="Richa Chandrawanshi"
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    adminName: e.target.value,
                                  },
                                },
                              })
                            }
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                        </div>
                        <div>
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Role / Title
                          </label>
                          <input
                            value={data.siteSettings.about.adminTitle || ''}
                            placeholder="Founder & Lead Artist"
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    adminTitle: e.target.value,
                                  },
                                },
                              })
                            }
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            About Page Eyebrow
                          </label>
                          <input
                            value={data.siteSettings.about.adminSectionEyebrow || ''}
                            placeholder="The Artist & Studio"
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    adminSectionEyebrow: e.target.value,
                                  },
                                },
                              })
                            }
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Artist Bio Paragraphs (separate paragraphs with blank line)
                          </label>
                          <textarea
                            rows={4}
                            value={data.siteSettings.about.bioParagraphs.join('\n\n')}
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    bioParagraphs: e.target.value
                                      .split(/\n{2,}/)
                                      .map((p) => p.trim())
                                      .filter(Boolean),
                                  },
                                },
                              })
                            }
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Studio Milestones / Achievements (one per line)
                          </label>
                          <textarea
                            rows={3}
                            value={data.siteSettings.about.achievements.join('\n')}
                            onChange={(e) =>
                              setData({
                                ...data,
                                siteSettings: {
                                  ...data.siteSettings,
                                  about: {
                                    ...data.siteSettings.about,
                                    achievements: e.target.value
                                      .split('\n')
                                      .map((line) => line.trim())
                                      .filter(Boolean),
                                  },
                                },
                              })
                            }
                            className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                          />
                        </div>
                      </div>
                    </div>
                  </section>
                    </div>
                  )}

                  {heroReelsSubTab === 'partners' && (
                    <AdminBrandLogosSection
                      title={data.siteSettings.brandLogosTitle || ''}
                      logos={data.siteSettings.brandLogos || []}
                      mediaAssets={data.mediaAssets || []}
                      saving={savingSettings}
                      uploadingMedia={uploadingMedia}
                      onEnsureMediaLoaded={() => {
                        void loadSections(['media-assets']);
                      }}
                      onChangeTitle={(brandLogosTitle) =>
                        setData({
                          ...data,
                          siteSettings: { ...data.siteSettings, brandLogosTitle },
                        })
                      }
                      onChangeLogos={(brandLogos) =>
                        setData({
                          ...data,
                          siteSettings: { ...data.siteSettings, brandLogos },
                        })
                      }
                      onSave={() =>
                        handleSaveSectionPatch(
                          {
                            brandLogosTitle: data.siteSettings.brandLogosTitle,
                            brandLogos: data.siteSettings.brandLogos,
                          },
                          'Partner logos & collaborations saved to Firestore.'
                        )
                      }
                      onUploadLogo={async (file) => {
                        setUploadingMedia(true);
                        try {
                          return await uploadViaGoogleDriveApi(file, 'catalogue');
                        } finally {
                          setUploadingMedia(false);
                        }
                      }}
                      onDeleteMedia={deleteMediaViaGoogleDriveApi}
                      notify={notify}
                      setError={(m) => setError(m)}
                    />
                  )}

                  {heroReelsSubTab === 'hero' && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                              {data.useHardcodedHero !== false
                                ? 'Hardcoded Hero ON · 0 DB Reads'
                                : 'Firebase Hero Active'}
                            </span>
                            <p className="font-display text-xl text-[var(--rca-ink)]">
                              Homepage Hero Video &amp; Copy Source
                            </p>
                          </div>
                          <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                            {data.useHardcodedHero !== false
                              ? 'Hardcoded Mode is ON: Homepage hero video, poster, headline & CTAs use built-in defaults. Your saved Firestore Hero fields below remain preserved.'
                              : 'Firebase Mode is ON: Homepage hero video, poster, headline & CTAs load from your saved Firestore data below.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={data.useHardcodedHero !== false}
                            onClick={() =>
                              handleToggleSettingFlag(
                                'useHardcodedHero',
                                data.useHardcodedHero === false,
                                'Hero Section'
                              )
                            }
                            className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                              data.useHardcodedHero !== false
                                ? 'border-emerald-600 bg-emerald-600'
                                : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                data.useHardcodedHero !== false ? 'translate-x-7' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                            {data.useHardcodedHero !== false ? 'Hardcoded' : 'Firebase'}
                          </span>
                        </div>
                      </div>

                  <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                          Hero Background Video &amp; Overlay Text
                        </h2>
                        <p className="text-xs text-[var(--rca-ink-muted)] mt-1">
                          Every badge, chip, heading, CTA, and link on the hero video is editable here. Leave any field blank to hide it.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleSaveSectionPatch(
                            {
                              useHardcodedHero: false,
                              heroVideoUrl: data.siteSettings.heroVideoUrl ?? null,
                              heroVideoPoster: data.siteSettings.heroVideoPoster ?? null,
                              heroEyebrow: data.siteSettings.heroEyebrow ?? '',
                              heroHeadline: data.siteSettings.heroHeadline ?? '',
                              heroSubheadline: data.siteSettings.heroSubheadline ?? '',
                              heroCtaLabel: data.siteSettings.heroCtaLabel ?? '',
                              heroCtaHref: data.siteSettings.heroCtaHref ?? '',
                              heroSecondaryCtaLabel: data.siteSettings.heroSecondaryCtaLabel ?? '',
                              heroSecondaryCtaHref: data.siteSettings.heroSecondaryCtaHref ?? '',
                              heroHighlights: (data.siteSettings.heroHighlights || [])
                                .map((h) => h.trim())
                                .filter(Boolean),
                              heroAtelierLabel: data.siteSettings.heroAtelierLabel ?? '',
                              heroAtelierLinkText: data.siteSettings.heroAtelierLinkText ?? '',
                              heroAtelierLinkHref: data.siteSettings.heroAtelierLinkHref ?? '',
                            },
                            'Hero video & overlay text saved and activated live from Firebase!'
                          )
                        }
                        className="rca-btn-primary px-6 py-2.5 text-xs disabled:opacity-60 shrink-0"
                      >
                        {savingSettings ? 'Saving...' : 'Save Hero Settings'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-7 space-y-4 text-xs">
                        <div>
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Hero Background Video URL (.mp4 / .webm)
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <input
                              value={data.siteSettings.heroVideoUrl || ''}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: {
                                    ...data.siteSettings,
                                    heroVideoUrl: e.target.value || null,
                                  },
                                })
                              }
                              placeholder="https://.../pouring-loop.mp4"
                              className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2.5"
                            />
                            <button
                              type="button"
                              onClick={() => setCloudPickerField({ kind: 'heroVideo' })}
                              className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                            >
                              <Cloud className="h-3.5 w-3.5" />
                              <span>Select from Cloud</span>
                            </button>
                            <label className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3.5 py-2 cursor-pointer">
                              <Upload className="h-3.5 w-3.5" />
                              <span>{uploadingMedia ? '...' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm"
                                className="sr-only"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  setUploadingMedia(true);
                                  try {
                                    const res = await uploadViaGoogleDriveApi(f, 'hero-media');
                                    setData({
                                      ...data,
                                      siteSettings: { ...data.siteSettings, heroVideoUrl: res.url },
                                    });
                                    notify('Hero video uploaded. Click Save Hero Settings.');
                                  } catch (err: unknown) {
                                    setError(err instanceof Error ? err.message : 'Upload failed');
                                  } finally {
                                    setUploadingMedia(false);
                                  }
                                }}
                              />
                            </label>
                          </div>
                        </div>

                        <div>
                          <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                            Hero Poster / Fallback Image URL (shown while video buffers)
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <input
                              value={data.siteSettings.heroVideoPoster || ''}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: {
                                    ...data.siteSettings,
                                    heroVideoPoster: e.target.value || null,
                                  },
                                })
                              }
                              placeholder="/images/gallery-hero.svg or Cloud URL"
                              className="flex-1 min-w-[180px] border border-[var(--rca-border-strong)] px-3 py-2"
                            />
                            <button
                              type="button"
                              onClick={() => setCloudPickerField({ kind: 'heroPoster' })}
                              className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                            >
                              <Cloud className="h-3.5 w-3.5" />
                              <span>Cloud</span>
                            </button>
                          </div>
                        </div>

                        <div className="border-t border-[var(--rca-border)] pt-4 space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-gold-text)]">
                              Hero Overlay Text &amp; Badges (blank = hidden)
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                setData({
                                  ...data,
                                  siteSettings: {
                                    ...data.siteSettings,
                                    heroEyebrow: '',
                                    heroHighlights: [],
                                    heroAtelierLabel: '',
                                  },
                                })
                              }
                              className="text-[10px] font-ui uppercase tracking-[0.12em] text-[var(--rca-ink-muted)] underline hover:text-[var(--rca-ink)]"
                            >
                              Clear optional badges/chips
                            </button>
                          </div>

                          <div>
                            <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                              Top Pill Badge / Eyebrow (leave blank to hide)
                            </label>
                            <input
                              value={data.siteSettings.heroEyebrow || ''}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: { ...data.siteSettings, heroEyebrow: e.target.value },
                                })
                              }
                              placeholder="e.g. Richa Chandrawanshi Arts · India (or leave blank)"
                              className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                            />
                          </div>

                          <div>
                            <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                              Hero Headline (leave blank to hide)
                            </label>
                            <input
                              value={data.siteSettings.heroHeadline || ''}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: { ...data.siteSettings, heroHeadline: e.target.value },
                                })
                              }
                              className="w-full border border-[var(--rca-border-strong)] px-3 py-2.5"
                            />
                          </div>

                          <div>
                            <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                              Hero Subheadline (leave blank to hide)
                            </label>
                            <textarea
                              rows={2}
                              value={data.siteSettings.heroSubheadline || ''}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: {
                                    ...data.siteSettings,
                                    heroSubheadline: e.target.value,
                                  },
                                })
                              }
                              className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Primary Button Label
                              </label>
                              <input
                                value={data.siteSettings.heroCtaLabel || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, heroCtaLabel: e.target.value },
                                  })
                                }
                                placeholder="Explore artworks (blank = hidden)"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Primary Button Link
                              </label>
                              <input
                                value={data.siteSettings.heroCtaHref || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, heroCtaHref: e.target.value },
                                  })
                                }
                                placeholder="/artworks"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Secondary Button Label
                              </label>
                              <input
                                value={data.siteSettings.heroSecondaryCtaLabel || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      heroSecondaryCtaLabel: e.target.value,
                                    },
                                  })
                                }
                                placeholder="Create with Richa (blank = hidden)"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Secondary Button Link
                              </label>
                              <input
                                value={data.siteSettings.heroSecondaryCtaHref || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      heroSecondaryCtaHref: e.target.value,
                                    },
                                  })
                                }
                                placeholder="/order-request?type=consultation"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                              Bottom Trust / Spec Chips (one per line · leave empty to hide)
                            </label>
                            <textarea
                              rows={3}
                              value={(data.siteSettings.heroHighlights || []).join('\n')}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  siteSettings: {
                                    ...data.siteSettings,
                                    heroHighlights: e.target.value.split('\n'),
                                  },
                                })
                              }
                              placeholder="Handcrafted to Order&#10;8–10 Week Studio Lead Time"
                              className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Bottom-Left Label
                              </label>
                              <input
                                value={data.siteSettings.heroAtelierLabel || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      heroAtelierLabel: e.target.value,
                                    },
                                  })
                                }
                                placeholder="e.g. Atelier Edition (blank = hide)"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Bottom-Left Link Text
                              </label>
                              <input
                                value={data.siteSettings.heroAtelierLinkText || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      heroAtelierLinkText: e.target.value,
                                    },
                                  })
                                }
                                placeholder="e.g. Lotus Pond → (blank = hide)"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                            <div>
                              <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                                Bottom-Left Link URL
                              </label>
                              <input
                                value={data.siteSettings.heroAtelierLinkHref || ''}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    siteSettings: {
                                      ...data.siteSettings,
                                      heroAtelierLinkHref: e.target.value,
                                    },
                                  })
                                }
                                placeholder="/collections/artworks/lotus-pond"
                                className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="lg:col-span-5 border border-[var(--rca-border)] bg-[#0F0F0E] p-3 text-white space-y-2">
                        <p className="font-ui text-[10px] uppercase tracking-[0.16em] text-[#DFC072]">
                          Live Preview
                        </p>
                        {data.siteSettings.heroVideoUrl ? (
                          <video
                            key={resolveMediaUrl(data.siteSettings.heroVideoUrl)}
                            src={resolveMediaUrl(data.siteSettings.heroVideoUrl)}
                            poster={resolveMediaUrl(data.siteSettings.heroVideoPoster || data.siteSettings.heroImage) || undefined}
                            controls
                            muted
                            loop
                            playsInline
                            className="w-full aspect-video object-cover bg-black"
                          />
                        ) : (
                          <div className="aspect-video flex items-center justify-center border border-[#2C2A25] text-xs text-[#9E9990] text-center p-4">
                            No video set — local fallback / Ken-Burns gallery showcase is active.
                          </div>
                        )}
                        <div className="p-2 text-[11px] text-stone-300 space-y-1 border-t border-[#2C2A25]">
                          {data.siteSettings.heroEyebrow && (
                            <p className="text-[#DFC072] uppercase tracking-widest text-[9px]">
                              {data.siteSettings.heroEyebrow}
                            </p>
                          )}
                          <p className="font-display text-lg text-white">
                            {data.siteSettings.heroHeadline || '(Headline hidden)'}
                          </p>
                          {data.siteSettings.heroSubheadline && (
                            <p className="text-stone-300">{data.siteSettings.heroSubheadline}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  </section>
                    </div>
                  )}

                  {heroReelsSubTab === 'reels' && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                              {data.useHardcodedReels !== false
                                ? 'Hardcoded Reels ON · 0 DB Reads'
                                : 'Firebase Reels Active'}
                            </span>
                            <p className="font-display text-xl text-[var(--rca-ink)]">
                              Instagram Reels Section Source
                            </p>
                          </div>
                          <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                            {data.useHardcodedReels !== false
                              ? 'Hardcoded Mode is ON: Homepage Reels strip uses built-in reels. Your saved Firestore reels below are preserved and will not change when toggling.'
                              : 'Firebase Mode is ON: Homepage Reels strip uses your saved Firestore reels and headings below.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={data.useHardcodedReels !== false}
                            onClick={() =>
                              handleToggleSettingFlag(
                                'useHardcodedReels',
                                data.useHardcodedReels === false,
                                'Reels Section'
                              )
                            }
                            className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                              data.useHardcodedReels !== false
                                ? 'border-emerald-600 bg-emerald-600'
                                : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                data.useHardcodedReels !== false ? 'translate-x-7' : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                            {data.useHardcodedReels !== false ? 'Hardcoded' : 'Firebase'}
                          </span>
                        </div>
                      </div>

                  <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                          Instagram Reels Manager (Firestore Form)
                        </h2>
                        <p className="text-xs text-[var(--rca-ink-secondary)] mt-1">
                          Paste public Instagram Reel URLs or direct MP4 links, arrange order, and save.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleSaveSectionPatch(
                            {
                              reels: data.siteSettings.reels,
                              reelsEyebrow: data.siteSettings.reelsEyebrow,
                              reelsTitle: data.siteSettings.reelsTitle,
                            },
                            'Reels saved to Firestore.'
                          )
                        }
                        className="rca-btn-primary px-6 py-2.5 text-xs shrink-0"
                      >
                        {savingSettings ? 'Saving...' : 'Save Reels to Firestore'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Reels Section Eyebrow
                        </label>
                        <input
                          value={data.siteSettings.reelsEyebrow || ''}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: { ...data.siteSettings, reelsEyebrow: e.target.value },
                            })
                          }
                          placeholder="Atelier in Motion · Reels"
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Reels Section Heading
                        </label>
                        <input
                          value={data.siteSettings.reelsTitle || ''}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: { ...data.siteSettings, reelsTitle: e.target.value },
                            })
                          }
                          placeholder="Inside the Resin Studio"
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                    </div>

                    <div className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-end text-xs">
                      <div className="md:col-span-4">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Instagram Reel URL *
                        </label>
                        <input
                          value={newReelUrl}
                          onChange={(e) => setNewReelUrl(e.target.value)}
                          placeholder="https://www.instagram.com/reel/..."
                          className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2"
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Reel Title *
                        </label>
                        <input
                          value={newReelTitle}
                          onChange={(e) => setNewReelTitle(e.target.value)}
                          placeholder="Pouring Lotus Layers"
                          className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2"
                        />
                      </div>
                      <div className="md:col-span-3">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Caption
                        </label>
                        <input
                          value={newReelCaption}
                          onChange={(e) => setNewReelCaption(e.target.value)}
                          placeholder="Process detail"
                          className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <button
                          type="button"
                          onClick={handleAddReel}
                          className="w-full rca-btn-primary py-2.5 text-xs"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Reel</span>
                        </button>
                      </div>
                      <div className="md:col-span-6">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Direct MP4/WebM Video (Recommended for Autoplay)
                        </label>
                        <div className="flex gap-2">
                          <input
                            value={newReelVideoUrl}
                            onChange={(e) => setNewReelVideoUrl(e.target.value)}
                            placeholder="https://.../reel.mp4 or Upload"
                            className="flex-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => setCloudPickerField({ kind: 'reelVideo' })}
                            className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2.5 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                          >
                            <Cloud className="h-3.5 w-3.5" />
                            <span>Cloud</span>
                          </button>
                          <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2 cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingMedia ? '...' : 'Upload MP4'}</span>
                            <input
                              type="file"
                              accept="video/mp4,video/webm"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                setUploadingMedia(true);
                                try {
                                  const res = await uploadViaGoogleDriveApi(f, 'reels');
                                  setNewReelVideoUrl(res.url);
                                  notify('Reel video uploaded. Click Add Reel & Save Reels.');
                                } catch (err: unknown) {
                                  setError(err instanceof Error ? err.message : 'Upload failed');
                                } finally {
                                  setUploadingMedia(false);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      <div className="md:col-span-6">
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Poster Thumbnail URL
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={newReelThumb}
                            onChange={(e) => setNewReelThumb(e.target.value)}
                            className="flex-1 min-w-[160px] border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2"
                          />
                          <button
                            type="button"
                            onClick={() => setCloudPickerField({ kind: 'reelThumb' })}
                            className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-3 py-2 text-[10px] font-ui uppercase text-[var(--rca-gold-text)] shrink-0"
                          >
                            <Cloud className="h-3.5 w-3.5" />
                            <span>Cloud</span>
                          </button>
                          <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2 text-[10px] font-ui uppercase cursor-pointer shrink-0">
                            <Upload className="h-3.5 w-3.5" />
                            <span>{uploadingMedia ? '...' : 'Upload'}</span>
                            <input
                              type="file"
                              accept="image/*"
                              className="sr-only"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                e.target.value = '';
                                if (!f) return;
                                setUploadingMedia(true);
                                try {
                                  const res = await uploadViaGoogleDriveApi(f, 'reels');
                                  setNewReelThumb(res.url);
                                  notify('Reel poster uploaded to Cloud. Click Add Reel & Save Reels.');
                                } catch (err: unknown) {
                                  setError(err instanceof Error ? err.message : 'Upload failed');
                                } finally {
                                  setUploadingMedia(false);
                                }
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    </div>

                    <div className="divide-y divide-[var(--rca-border)] border border-[var(--rca-border)]">
                      {[...data.siteSettings.reels]
                        .sort((a, b) => a.order - b.order)
                        .map((reel, idx, arr) => {
                          const parsed = parseInstagramReel(reel.reelUrl);
                          return (
                            <div
                              key={reel.id}
                              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
                            >
                              <div className="space-y-1 min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-display text-lg text-[var(--rca-ink)]">
                                    {reel.title}
                                  </span>
                                  <span
                                    className={`border px-2 py-0.5 text-[10px] uppercase font-ui ${
                                      reel.videoUrl
                                        ? STATUS_BADGE.live
                                        : parsed.isSpecificPost
                                        ? STATUS_BADGE.confirmed
                                        : STATUS_BADGE.draft
                                    }`}
                                  >
                                    {reel.videoUrl
                                      ? 'Autoplay MP4'
                                      : parsed.isSpecificPost
                                      ? 'Instagram Embed'
                                      : 'Poster'}
                                  </span>
                                </div>
                                <p className="text-[var(--rca-ink-secondary)]">{reel.caption}</p>
                                <input
                                  value={reel.reelUrl}
                                  placeholder="Instagram /reel/... URL"
                                  onChange={(e) => {
                                    const next = data.siteSettings.reels.map((r) =>
                                      r.id === reel.id ? { ...r, reelUrl: e.target.value } : r
                                    );
                                    setData({
                                      ...data,
                                      siteSettings: { ...data.siteSettings, reels: next },
                                    });
                                    setSettingsDirty(true);
                                  }}
                                  className="w-full max-w-md border border-[var(--rca-border)] px-2 py-1 text-[11px]"
                                />
                                <div className="flex flex-wrap items-center gap-1.5 pt-1 max-w-xl">
                                  <input
                                    value={reel.thumbnailUrl || ''}
                                    placeholder="Poster Thumbnail URL"
                                    onChange={(e) => {
                                      const next = data.siteSettings.reels.map((r) =>
                                        r.id === reel.id ? { ...r, thumbnailUrl: e.target.value } : r
                                      );
                                      setData({
                                        ...data,
                                        siteSettings: { ...data.siteSettings, reels: next },
                                      });
                                      setSettingsDirty(true);
                                    }}
                                    className="flex-1 min-w-[160px] border border-[var(--rca-border)] px-2 py-1 text-[11px]"
                                  />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCloudPickerField({ kind: 'existingReelThumb', reelId: reel.id })
                                    }
                                    className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2 py-1 font-ui text-[9px] uppercase text-[var(--rca-gold-text)]"
                                  >
                                    <Cloud className="h-3 w-3" />
                                    <span>Thumb Cloud</span>
                                  </button>
                                  <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-2 py-1 font-ui text-[9px] uppercase cursor-pointer hover:border-[var(--rca-gold)]">
                                    <Upload className="h-3 w-3" />
                                    <span>Thumb Upload</span>
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="sr-only"
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        e.target.value = '';
                                        if (!f) return;
                                        setUploadingMedia(true);
                                        try {
                                          const res = await uploadViaGoogleDriveApi(f, 'reels');
                                          const next = data.siteSettings.reels.map((r) =>
                                            r.id === reel.id ? { ...r, thumbnailUrl: res.url } : r
                                          );
                                          setData({
                                            ...data,
                                            siteSettings: { ...data.siteSettings, reels: next },
                                          });
                                          setSettingsDirty(true);
                                          notify(`Uploaded poster for "${reel.title}". Click Save Reels.`);
                                        } catch (err: unknown) {
                                          setError(err instanceof Error ? err.message : 'Upload failed');
                                        } finally {
                                          setUploadingMedia(false);
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCloudPickerField({ kind: 'existingReelVideo', reelId: reel.id })
                                  }
                                  className="inline-flex items-center gap-1 border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2.5 py-1.5 font-ui text-[10px] uppercase text-[var(--rca-gold-text)]"
                                >
                                  <Cloud className="h-3 w-3" />
                                  <span>MP4 Cloud</span>
                                </button>
                                <label className="inline-flex items-center gap-1 border border-[var(--rca-border-strong)] px-2.5 py-1.5 font-ui text-[10px] uppercase cursor-pointer hover:border-[var(--rca-gold)]">
                                  <Upload className="h-3 w-3" />
                                  <span>{reel.videoUrl ? 'Replace MP4' : 'Upload MP4'}</span>
                                  <input
                                    type="file"
                                    accept="video/mp4,video/webm"
                                    className="sr-only"
                                    onChange={async (e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      setUploadingMedia(true);
                                      try {
                                        const res = await uploadViaGoogleDriveApi(f, 'reels');
                                        const next = data.siteSettings.reels.map((r) =>
                                          r.id === reel.id ? { ...r, videoUrl: res.url } : r
                                        );
                                        setData({
                                          ...data,
                                          siteSettings: { ...data.siteSettings, reels: next },
                                        });
                                        setSettingsDirty(true);
                                        notify(`Uploaded video for "${reel.title}". Click Save Reels.`);
                                      } catch (err: unknown) {
                                        setError(err instanceof Error ? err.message : 'Upload failed');
                                      } finally {
                                        setUploadingMedia(false);
                                      }
                                    }}
                                  />
                                </label>
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveReel(idx, -1)}
                                  className="border border-[var(--rca-border)] p-1.5 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === arr.length - 1}
                                  onClick={() => handleMoveReel(idx, 1)}
                                  className="border border-[var(--rca-border)] p-1.5 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const next = data.siteSettings.reels.filter((r) => r.id !== reel.id);
                                    setData({
                                      ...data,
                                      siteSettings: { ...data.siteSettings, reels: next },
                                    });
                                    setSettingsDirty(true);
                                  }}
                                  className="border border-red-200 p-1.5 text-[var(--rca-danger)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </section>
                    </div>
                  )}

                  {/* Runtime Spatial Light & Preview Medium Visualizer Manager */}
                  {heroReelsSubTab === 'visualizer' && (
                    <div className="space-y-6">
                      <div className="rounded-2xl border border-[var(--rca-gold)]/50 bg-[var(--rca-gold-tint)]/35 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-ui text-[10px] uppercase tracking-[0.16em] rounded-full border border-[var(--rca-gold)] bg-[var(--rca-card)] px-2.5 py-0.5 text-[var(--rca-gold-text)] font-semibold">
                              {data.useHardcodedVisualizer !== false
                                ? 'Hardcoded Visualizer ON · 0 DB Reads'
                                : 'Firebase Visualizer Active'}
                            </span>
                            <p className="font-display text-xl text-[var(--rca-ink)]">
                              Spatial Visualizer Source
                            </p>
                          </div>
                          <p className="text-xs text-[var(--rca-ink-secondary)] max-w-2xl">
                            {data.useHardcodedVisualizer !== false
                              ? 'Hardcoded Mode is ON: Lighting moods and Preview Medium cards use built-in defaults. Your saved Firestore Visualizer fields below remain preserved.'
                              : 'Firebase Mode is ON: Lighting moods and Preview Medium cards load from your saved Firestore data below.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={data.useHardcodedVisualizer !== false}
                            onClick={() =>
                              handleToggleSettingFlag(
                                'useHardcodedVisualizer',
                                data.useHardcodedVisualizer === false,
                                'Spatial Visualizer'
                              )
                            }
                            className={`relative inline-flex h-7 w-13 items-center rounded-full border transition-colors ${
                              data.useHardcodedVisualizer !== false
                                ? 'border-emerald-600 bg-emerald-600'
                                : 'border-[var(--rca-border-strong)] bg-[var(--rca-surface-muted)]'
                            }`}
                          >
                            <span
                              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                                data.useHardcodedVisualizer !== false
                                  ? 'translate-x-7'
                                  : 'translate-x-1'
                              }`}
                            />
                          </button>
                          <span className="font-ui text-[11px] uppercase tracking-[0.12em] font-medium">
                            {data.useHardcodedVisualizer !== false ? 'Hardcoded' : 'Firebase'}
                          </span>
                        </div>
                      </div>

                  <section className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 sm:p-8 space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[var(--rca-border)] pb-4">
                      <div>
                        <p className="font-ui text-xs uppercase tracking-[0.18em] text-[var(--rca-gold-text)]">
                          Homepage Preview Section
                        </p>
                        <h2 className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]">
                          Spatial Light &amp; Preview Medium Manager
                        </h2>
                        <p className="text-xs text-[var(--rca-ink-secondary)] mt-1">
                          Edit lighting moods (Daylight, Warm 2700K Spot, Evening) and Preview Medium tabs (Lotus Pond, Ocean, Lighting, titles, images &amp; links) at runtime.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() =>
                          handleSaveSectionPatch(
                            {
                              visualizerEyebrow: data.siteSettings.visualizerEyebrow,
                              visualizerTitle: data.siteSettings.visualizerTitle,
                              visualizerMoods: data.siteSettings.visualizerMoods,
                              visualizerItems: data.siteSettings.visualizerItems,
                            },
                            'Spatial Visualizer settings saved to Firestore.'
                          )
                        }
                        className="rca-btn-primary px-6 py-2.5 text-xs shrink-0"
                      >
                        {savingSettings ? 'Saving...' : 'Save Visualizer'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Section Eyebrow
                        </label>
                        <input
                          value={data.siteSettings.visualizerEyebrow}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                visualizerEyebrow: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                      <div>
                        <label className="block font-ui uppercase tracking-[0.12em] mb-1">
                          Section Heading
                        </label>
                        <input
                          value={data.siteSettings.visualizerTitle}
                          onChange={(e) =>
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                visualizerTitle: e.target.value,
                              },
                            })
                          }
                          className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                        />
                      </div>
                    </div>

                    {/* Lighting Moods */}
                    <div className="space-y-3 text-xs">
                      <p className="font-ui uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                        Lighting Moods
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {(
                          data.siteSettings.visualizerMoods || [
                            { id: 'daylight', label: 'North Daylight', note: '' },
                            { id: 'warm', label: 'Warm 2700K Spot', note: '' },
                            { id: 'evening', label: 'Evening Ambient', note: '' },
                          ]
                        ).map((m, idx, arr) => (
                          <div key={m.id} className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-3.5 space-y-2">
                            <p className="font-ui text-[10px] uppercase text-[var(--rca-ink-muted)]">
                              Mode: {m.id}
                            </p>
                            <input
                              value={m.label}
                              placeholder="Mood Label"
                              onChange={(e) => {
                                const next: VisualizerMoodItem[] = [...arr];
                                next[idx] = { ...m, label: e.target.value };
                                setData({
                                  ...data,
                                  siteSettings: { ...data.siteSettings, visualizerMoods: next },
                                });
                              }}
                              className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
                            />
                            <textarea
                              rows={2}
                              value={m.note}
                              placeholder="Description note..."
                              onChange={(e) => {
                                const next: VisualizerMoodItem[] = [...arr];
                                next[idx] = { ...m, note: e.target.value };
                                setData({
                                  ...data,
                                  siteSettings: { ...data.siteSettings, visualizerMoods: next },
                                });
                              }}
                              className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Preview Medium Items */}
                    <div className="space-y-3 text-xs">
                      <div className="flex items-center justify-between">
                        <p className="font-ui uppercase tracking-[0.14em] text-[var(--rca-gold-text)]">
                          Preview Medium Tabs
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            const current = data.siteSettings.visualizerItems || [];
                            const nextItem: VisualizerMediumItem = {
                              id: `vis_${Date.now()}`,
                              label: 'New Series',
                              title: 'New Artwork Title',
                              imageUrl: '/images/gallery-lotus.svg',
                              href: '/collections/artworks',
                              ctaLabel: 'Explore This Series',
                            };
                            setData({
                              ...data,
                              siteSettings: {
                                ...data.siteSettings,
                                visualizerItems: [...current, nextItem],
                              },
                            });
                            setSettingsDirty(true);
                          }}
                          className="border border-[var(--rca-border-strong)] px-3 py-1.5 font-ui text-[10px] uppercase"
                        >
                          + Add Preview Medium
                        </button>
                      </div>

                      <div className="space-y-3">
                        {(data.siteSettings.visualizerItems || []).map((item, idx, arr) => (
                          <div
                            key={item.id}
                            className="border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                          >
                            <div className="md:col-span-2">
                              <label className="block text-[10px] uppercase mb-1">Tab Label</label>
                              <input
                                value={item.label}
                                onChange={(e) => {
                                  const next = [...arr];
                                  next[idx] = { ...item, label: e.target.value };
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, visualizerItems: next },
                                  });
                                }}
                                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
                              />
                            </div>
                            <div className="md:col-span-3">
                              <label className="block text-[10px] uppercase mb-1">Display Title</label>
                              <input
                                value={item.title}
                                onChange={(e) => {
                                  const next = [...arr];
                                  next[idx] = { ...item, title: e.target.value };
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, visualizerItems: next },
                                  });
                                }}
                                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
                              />
                            </div>
                            <div className="md:col-span-3">
                              <label className="block text-[10px] uppercase mb-1">Series Link (href)</label>
                              <input
                                value={item.href}
                                onChange={(e) => {
                                  const next = [...arr];
                                  next[idx] = { ...item, href: e.target.value };
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, visualizerItems: next },
                                  });
                                }}
                                className="w-full border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-1.5"
                              />
                            </div>
                            <div className="md:col-span-3">
                              <label className="block text-[10px] uppercase mb-1">Image URL</label>
                              <div className="flex gap-1">
                                <input
                                  value={item.imageUrl}
                                  onChange={(e) => {
                                    const next = [...arr];
                                    next[idx] = { ...item, imageUrl: e.target.value };
                                    setData({
                                      ...data,
                                      siteSettings: { ...data.siteSettings, visualizerItems: next },
                                    });
                                  }}
                                  className="flex-1 min-w-0 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2 py-1.5"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCloudPickerField({ kind: 'visualizerItem', index: idx })
                                  }
                                  title="Select from Cloud"
                                  className="border border-[var(--rca-gold)] bg-[var(--rca-gold-tint)] px-2 py-1.5 inline-flex items-center gap-1 text-[10px] text-[var(--rca-gold-text)]"
                                >
                                  <Cloud className="h-3.5 w-3.5" />
                                </button>
                                <label className="border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2 py-1.5 cursor-pointer inline-flex items-center gap-1">
                                  <Upload className="h-3.5 w-3.5" />
                                  <input
                                    type="file"
                                    accept="image/*"
                                    className="sr-only"
                                    onChange={async (e) => {
                                      const f = e.target.files?.[0];
                                      if (!f) return;
                                      try {
                                        const res = await uploadViaGoogleDriveApi(f, 'catalogue');
                                        const next = [...arr];
                                        next[idx] = { ...item, imageUrl: res.url };
                                        setData({
                                          ...data,
                                          siteSettings: { ...data.siteSettings, visualizerItems: next },
                                        });
                                        notify('Visualizer image uploaded to Cloud. Click Save Visualizer.');
                                      } catch (err: unknown) {
                                        setError(err instanceof Error ? err.message : 'Upload failed');
                                      }
                                    }}
                                  />
                                </label>
                              </div>
                            </div>
                            <div className="md:col-span-1 flex justify-end pt-4">
                              <button
                                type="button"
                                onClick={() => {
                                  const next = arr.filter((_, i) => i !== idx);
                                  setData({
                                    ...data,
                                    siteSettings: { ...data.siteSettings, visualizerItems: next },
                                  });
                                }}
                                className="border border-red-200 bg-[var(--rca-card)] p-1.5 text-[var(--rca-danger)]"
                                aria-label="Delete preview item"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                    </div>
                  )}
                </div>
              )}

              {/* NOTIFICATIONS & FCM SETTINGS */}
              {tab === 'settings' && (
                <AdminSettingsNotificationsSection
                  siteSettings={data.siteSettings}
                  useDefaultSettingsRule={data.useDefaultSettingsRule !== false}
                  onToggleDefaultRule={handleToggleDefaultRule}
                  onUpdateSettings={(next) => {
                    setData((prev) => (prev ? { ...prev, siteSettings: next } : prev));
                    setSettingsDirty(true);
                  }}
                  onSaveSettings={(next, options) =>
                    handleSaveSettings(next, 'Notification & FCM preferences saved.', options)
                  }
                  onSaveSectionPatch={handleSaveSectionPatch}
                  adminUsers={
                    data.adminUsers && data.adminUsers.length > 0
                      ? data.adminUsers
                      : (data.users || []).filter(
                          (u) => u.isAdmin || u.role === 'owner' || u.role === 'editor'
                        )
                  }
                  actorEmail={data.actor.email}
                  currentUid={user?.uid}
                  getAuthHeaders={getAuthHeaders}
                  notify={notify}
                  setError={(m) => setError(m)}
                  refreshSettings={() => loadSections(['settings-admins'], true)}
                />
              )}

              {/* LAUNCH SCHEDULE */}
              {tab === 'launch' && (
                <div className="border border-[var(--rca-border)] bg-[var(--rca-card)] p-6 space-y-4">
                  <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                    Launch Schedule (Coming Soon &amp; Draft Collections)
                  </h2>
                  <div className="divide-y divide-[var(--rca-border)]">
                    {data.catalogue.themes.map((theme) => {
                      const originalLaunchAt = theme.launch.launchAt
                        ? theme.launch.launchAt.slice(0, 16)
                        : '';
                      const draft = launchDrafts[theme.id] || {
                        launchAt: originalLaunchAt,
                        status: theme.status,
                      };
                      const isDirty =
                        draft.launchAt !== originalLaunchAt || draft.status !== theme.status;
                      return (
                        <div
                          key={theme.id}
                          className="py-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-center text-xs"
                        >
                          <div className="md:col-span-4">
                            <p className="font-display text-lg text-[var(--rca-ink)]">
                              {theme.name}
                            </p>
                            <p className="text-[var(--rca-ink-muted)]">
                              Status: {theme.status}
                              {isDirty ? ' · Unsaved changes' : ''}
                            </p>
                          </div>
                          <div className="md:col-span-4">
                            <input
                              type="datetime-local"
                              value={draft.launchAt}
                              onChange={(e) =>
                                setLaunchDrafts((prev) => ({
                                  ...prev,
                                  [theme.id]: { ...draft, launchAt: e.target.value },
                                }))
                              }
                              className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                            />
                          </div>
                          <div className="md:col-span-4 flex items-center justify-end gap-2">
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setLaunchDrafts((prev) => ({
                                  ...prev,
                                  [theme.id]: {
                                    ...draft,
                                    status: e.target.value as EntityStatus,
                                  },
                                }))
                              }
                              className="border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                            >
                              {['draft', 'coming_soon', 'live', 'hidden', 'archived'].map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              disabled={!isDirty}
                              onClick={() =>
                                setConfirmAction({
                                  title: `Save Launch Schedule for "${theme.name}"?`,
                                  message: `Set status to "${draft.status}" and launch date to "${draft.launchAt || 'None'}"?`,
                                  confirmLabel: 'Confirm & Save',
                                  onConfirm: async () => {
                                    try {
                                      const val = draft.launchAt
                                        ? `${draft.launchAt}:00+05:30`
                                        : null;
                                      await postAdmin('catalogue', {
                                        kind: 'theme',
                                        data: {
                                          ...theme,
                                          status: draft.status,
                                          launch: {
                                            ...theme.launch,
                                            launchAt: val,
                                            countdown: Boolean(val),
                                          },
                                        },
                                      });
                                      setLaunchDrafts((prev) => {
                                        const next = { ...prev };
                                        delete next[theme.id];
                                        return next;
                                      });
                                      notify(`Saved launch schedule for ${theme.name}`);
                                    } catch (err: unknown) {
                                      setError(
                                        err instanceof Error ? err.message : 'Unable to update'
                                      );
                                    }
                                  },
                                })
                              }
                              className="rca-btn-primary px-3.5 py-1.5 text-[10px] disabled:opacity-40"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Confirm Enquiry -> Create Order Modal */}
      {confirmingEnquiry && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">
              Confirm Order · {confirmingEnquiry.customerName}
            </h2>
            <div className="space-y-3 text-xs">
              {confirmingEnquiry.items.map((item, idx) => (
                <div key={idx} className="border border-[var(--rca-border)] p-3 space-y-1.5">
                  <p className="font-medium">
                    {item.artworkName} ({item.sizeInches}) × {item.quantity}
                  </p>
                  <label className="block text-[var(--rca-ink-muted)]">Unit Amount (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={unitPrices[idx] || 0}
                    onChange={(e) => {
                      const next = [...unitPrices];
                      next[idx] = Number(e.target.value) || 0;
                      setUnitPrices(next);
                    }}
                    className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  />
                </div>
              ))}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[var(--rca-ink-muted)] mb-1">
                    Shipping &amp; Crating (INR)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={shippingInr}
                    onChange={(e) => setShippingInr(Number(e.target.value) || 0)}
                    className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  />
                </div>
                <div>
                  <label className="block text-[var(--rca-ink-muted)] mb-1">Discount (INR)</label>
                  <input
                    type="number"
                    min={0}
                    value={discountInr}
                    onChange={(e) => setDiscountInr(Number(e.target.value) || 0)}
                    className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                  />
                </div>
              </div>
              <div className="bg-[var(--rca-canvas-warm)] border border-[var(--rca-border)] p-3 flex justify-between font-medium">
                <span>Calculated Order Total</span>
                <span>₹{confirmTotal.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <label className="block text-[var(--rca-ink-muted)] mb-1">Order Notes</label>
                <textarea
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                />
              </div>
              {renderInlinePaymentFields(confirmTotal)}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={creatingOrderAndLink}
                onClick={() => setConfirmingEnquiry(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingOrderAndLink}
                onClick={async () => {
                  const chosenAmount =
                    inlinePayAmount > 0
                      ? inlinePayAmount
                      : inlinePayPurpose === 'advance'
                      ? Math.round(confirmTotal * 0.5)
                      : confirmTotal;
                  if (generateLinkNow && chosenAmount <= 0) {
                    setError('Please enter item pricing or payment link amount above ₹0.');
                    return;
                  }
                  setCreatingOrderAndLink(true);
                  try {
                    const res = (await postAdmin('orders', {
                      enquiryId: confirmingEnquiry.id,
                      userId: confirmingEnquiry.userId,
                      customerName: confirmingEnquiry.customerName,
                      customerEmail: confirmingEnquiry.email,
                      instagramId: confirmingEnquiry.instagramId,
                      whatsappNumber: confirmingEnquiry.whatsappNumber,
                      deliveryName: confirmingEnquiry.deliveryName,
                      deliveryAddress: confirmingEnquiry.deliveryAddress,
                      pincode: confirmingEnquiry.pincode,
                      city: confirmingEnquiry.city,
                      state: confirmingEnquiry.state,
                      deliveryPhone: confirmingEnquiry.deliveryPhone,
                      items: confirmingEnquiry.items.map((it, i) => ({
                        ...it,
                        unitAmountInr: unitPrices[i] || 0,
                      })),
                      shippingInr,
                      discountInr,
                      notes: orderNotes,
                      skipOrderEmail: generateLinkNow,
                    })) as {
                      order: OrderRecord;
                      portalUrl?: string;
                      emailResult?: { sent: boolean; status: string } | null;
                    };

                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    let portalUrl = res.portalUrl || `${origin}/pay/${res.order.orderRef}`;
                    let paymentUrl = portalUrl;
                    let isSimulated = false;
                    let emailResult = res.emailResult || null;

                    if (generateLinkNow) {
                      const linkRes = await issuePaymentLinkForOrder({
                        order: res.order,
                        method: inlinePayMethod,
                        purpose: inlinePayPurpose,
                        amountInr: chosenAmount,
                      });
                      portalUrl = linkRes.portalUrl;
                      paymentUrl = linkRes.paymentUrl;
                      isSimulated = Boolean(linkRes.isSimulated);
                      emailResult = linkRes.emailResult;
                      await loadSections(['orders'], true);
                    }

                    setConfirmingEnquiry(null);
                    setTab('orders');
                    setCopiedPaymentUrl(false);
                    setCreatedPaymentSummary({
                      orderRef: res.order.orderRef,
                      customerName: res.order.customerName,
                      customerEmail: res.order.customerEmail,
                      whatsappNumber: res.order.whatsappNumber,
                      amountInr: generateLinkNow ? chosenAmount : res.order.totalInr,
                      totalInr: res.order.totalInr,
                      portalUrl,
                      paymentUrl,
                      isSimulated,
                      emailSent: Boolean(emailResult?.sent),
                      emailStatus: emailResult?.status || 'not_attempted',
                    });
                    notify(`Confirmed order ${res.order.orderRef}.`);
                  } catch (err: unknown) {
                    setError(err instanceof Error ? err.message : 'Unable to create order');
                  } finally {
                    setCreatingOrderAndLink(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 text-xs"
              >
                {creatingOrderAndLink
                  ? 'Creating...'
                  : generateLinkNow
                  ? 'Create Order & Payment Link'
                  : 'Create Official Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Workshop Registration -> Create Payment Order Modal */}
      {confirmingWorkshop && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-md w-full p-6 space-y-4 text-xs">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">
              Create Workshop Payment · {confirmingWorkshop.customerName}
            </h2>
            <p className="text-[var(--rca-ink-secondary)]">
              {confirmingWorkshop.eventTitle} ({confirmingWorkshop.workshopType} · {confirmingWorkshop.city} · {confirmingWorkshop.eventDate})
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[var(--rca-ink-muted)] mb-1">Workshop Fee (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={wsFeeInr}
                  onChange={(e) => setWsFeeInr(Number(e.target.value) || 0)}
                  className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-[var(--rca-ink-muted)] mb-1">Discount (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={wsDiscountInr}
                  onChange={(e) => setWsDiscountInr(Number(e.target.value) || 0)}
                  className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
                />
              </div>
            </div>
            <div className="bg-[var(--rca-canvas-warm)] border border-[var(--rca-border)] p-3 flex justify-between font-medium">
              <span>Payable Total</span>
              <span>₹{Math.max(0, wsFeeInr - wsDiscountInr).toLocaleString('en-IN')}</span>
            </div>
            <div>
              <label className="block text-[var(--rca-ink-muted)] mb-1">Notes</label>
              <textarea
                rows={2}
                value={wsOrderNotes}
                onChange={(e) => setWsOrderNotes(e.target.value)}
                className="w-full border border-[var(--rca-border-strong)] px-2.5 py-1.5"
              />
            </div>
            {renderInlinePaymentFields(Math.max(0, wsFeeInr - wsDiscountInr))}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={creatingOrderAndLink}
                onClick={() => setConfirmingWorkshop(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingOrderAndLink}
                onClick={async () => {
                  const payableTotal = Math.max(0, wsFeeInr - wsDiscountInr);
                  const chosenAmount =
                    inlinePayAmount > 0
                      ? inlinePayAmount
                      : inlinePayPurpose === 'advance'
                      ? Math.round(payableTotal * 0.5)
                      : payableTotal;
                  if (generateLinkNow && chosenAmount <= 0) {
                    setError('Please enter a workshop payment amount above ₹0.');
                    return;
                  }
                  setCreatingOrderAndLink(true);
                  try {
                    const res = (await postAdmin('orders', {
                      workshopRegistrationId: confirmingWorkshop.id,
                      userId: confirmingWorkshop.userId,
                      customerName: confirmingWorkshop.customerName,
                      customerEmail: confirmingWorkshop.email,
                      instagramId: 'N/A',
                      whatsappNumber: confirmingWorkshop.whatsappNumber,
                      deliveryName: confirmingWorkshop.customerName,
                      deliveryAddress: `Workshop: ${confirmingWorkshop.city}`,
                      pincode: '000000',
                      city: confirmingWorkshop.city || 'N/A',
                      state: 'N/A',
                      deliveryPhone: confirmingWorkshop.whatsappNumber,
                      items: [
                        {
                          artworkId: confirmingWorkshop.eventId,
                          artworkName: `Workshop: ${confirmingWorkshop.eventTitle}`,
                          themeName: confirmingWorkshop.workshopType,
                          variantId: 'workshop-seat',
                          sizeInches: `${confirmingWorkshop.city} · ${confirmingWorkshop.eventDate}`,
                          quantity: 1,
                          unitAmountInr: wsFeeInr,
                        },
                      ],
                      shippingInr: 0,
                      discountInr: wsDiscountInr,
                      notes: wsOrderNotes,
                      skipOrderEmail: generateLinkNow,
                    })) as {
                      order: OrderRecord;
                      portalUrl?: string;
                      emailResult?: { sent: boolean; status: string } | null;
                    };

                    const origin = typeof window !== 'undefined' ? window.location.origin : '';
                    let portalUrl = res.portalUrl || `${origin}/pay/${res.order.orderRef}`;
                    let paymentUrl = portalUrl;
                    let isSimulated = false;
                    let emailResult = res.emailResult || null;

                    if (generateLinkNow) {
                      const linkRes = await issuePaymentLinkForOrder({
                        order: res.order,
                        method: inlinePayMethod,
                        purpose: inlinePayPurpose,
                        amountInr: chosenAmount,
                      });
                      portalUrl = linkRes.portalUrl;
                      paymentUrl = linkRes.paymentUrl;
                      isSimulated = Boolean(linkRes.isSimulated);
                      emailResult = linkRes.emailResult;
                      await loadSections(['orders'], true);
                    }

                    setConfirmingWorkshop(null);
                    setTab('orders');
                    setCopiedPaymentUrl(false);
                    setCreatedPaymentSummary({
                      orderRef: res.order.orderRef,
                      customerName: res.order.customerName,
                      customerEmail: res.order.customerEmail,
                      whatsappNumber: res.order.whatsappNumber,
                      amountInr: generateLinkNow ? chosenAmount : res.order.totalInr,
                      totalInr: res.order.totalInr,
                      portalUrl,
                      paymentUrl,
                      isSimulated,
                      emailSent: Boolean(emailResult?.sent),
                      emailStatus: emailResult?.status || 'not_attempted',
                    });
                    notify(`Workshop payment order ${res.order.orderRef} created.`);
                  } catch (err: unknown) {
                    setError(err instanceof Error ? err.message : 'Unable to create workshop payment');
                  } finally {
                    setCreatingOrderAndLink(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 text-xs"
              >
                {creatingOrderAndLink
                  ? 'Creating...'
                  : generateLinkNow
                  ? 'Create Payment & Link'
                  : 'Create Payment Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Generate Payment Link / QR Modal */}
      {payOrderTarget && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-border-strong)] max-w-md w-full p-6 space-y-4">
            <h2 className="font-display text-2xl text-[var(--rca-ink)]">
              Generate Payment · {payOrderTarget.orderRef}
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block uppercase font-ui tracking-[0.12em] mb-1">Method</label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="both">Both (Razorpay Link + UPI QR)</option>
                  <option value="razorpay_link">Razorpay Only (Link &amp; Checkout)</option>
                  <option value="razorpay_qr">QR Only (Razorpay Dynamic UPI QR)</option>
                  <option value="manual_upi">Manual Studio UPI QR</option>
                </select>
              </div>
              <div>
                <label className="block uppercase font-ui tracking-[0.12em] mb-1">Purpose</label>
                <select
                  value={payPurpose}
                  onChange={(e) => setPayPurpose(e.target.value as PaymentPurpose)}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                >
                  <option value="advance">Advance</option>
                  <option value="balance">Balance</option>
                  <option value="full">Full Payment</option>
                </select>
              </div>
              <div>
                <label className="block uppercase font-ui tracking-[0.12em] mb-1">Amount (INR)</label>
                <input
                  type="number"
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
                  className="w-full border border-[var(--rca-border-strong)] px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPayOrderTarget(null)}
                className="border border-[var(--rca-border-strong)] px-4 py-2 font-ui text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={creatingOrderAndLink}
                onClick={async () => {
                  setCreatingOrderAndLink(true);
                  try {
                    const linkRes = await issuePaymentLinkForOrder({
                      order: payOrderTarget,
                      method: payMethod,
                      purpose: payPurpose,
                      amountInr: payAmount,
                    });
                    const targetOrder = payOrderTarget;
                    setPayOrderTarget(null);
                    await loadSections(['orders'], true);
                    setCopiedPaymentUrl(false);
                    setCreatedPaymentSummary({
                      orderRef: targetOrder.orderRef,
                      customerName: targetOrder.customerName,
                      customerEmail: targetOrder.customerEmail,
                      whatsappNumber: targetOrder.whatsappNumber,
                      amountInr: payAmount,
                      totalInr: targetOrder.totalInr,
                      portalUrl: linkRes.portalUrl,
                      paymentUrl: linkRes.paymentUrl,
                      isSimulated: Boolean(linkRes.isSimulated),
                      emailSent: Boolean(linkRes.emailResult?.sent),
                      emailStatus: linkRes.emailResult?.status || 'not_attempted',
                    });
                    notify(
                      linkRes.isSimulated
                        ? 'Payment link created in preview mode.'
                        : 'Payment link/QR generated.'
                    );
                  } catch (err: unknown) {
                    setError(err instanceof Error ? err.message : 'Failed to generate payment');
                  } finally {
                    setCreatingOrderAndLink(false);
                  }
                }}
                className="rca-btn-primary px-5 py-2 text-xs"
              >
                {creatingOrderAndLink ? 'Generating...' : 'Generate & Email'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Payment Created & Ready to Share Confirmation Modal */}
      {createdPaymentSummary && (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <div className="bg-[var(--rca-card)] border border-[var(--rca-gold)] max-w-lg w-full p-6 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-6 w-6 text-[#1F6E4A] shrink-0" />
                <div>
                  <h2 className="font-display text-2xl text-[var(--rca-ink)]">
                    Payment Link Ready · {createdPaymentSummary.orderRef}
                  </h2>
                  <p className="text-[var(--rca-ink-muted)] mt-0.5">
                    {createdPaymentSummary.customerName} · Due Now: ₹{createdPaymentSummary.amountInr.toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCreatedPaymentSummary(null)}
                aria-label="Close"
                className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {createdPaymentSummary.emailSent ? (
              <div className="border-l-4 border-[#1F6E4A] bg-emerald-500/10 p-3 text-[#1F6E4A]">
                Automatic email with the payment link was sent to{' '}
                <strong>{createdPaymentSummary.customerEmail}</strong>.
              </div>
            ) : (
              <div className="border-l-4 border-amber-500 bg-amber-500/10 p-3 text-[var(--rca-ink-secondary)]">
                <strong>Email Status:</strong>{' '}
                {createdPaymentSummary.emailStatus === 'skipped_mailer_not_configured'
                  ? 'Server SMTP / Resend is not configured in .env.local yet — click "Send via Email App" below to send immediately.'
                  : `Could not auto-send via server (${createdPaymentSummary.emailStatus}). Use "Send via Email App" below.`}
              </div>
            )}

            <div className="space-y-2 border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-3.5">
              <p className="font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]">
                Direct Payment Link
              </p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={createdPaymentSummary.paymentUrl}
                  className="flex-1 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-2.5 py-2 text-xs select-all"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(createdPaymentSummary.paymentUrl);
                      setCopiedPaymentUrl(true);
                      notify('Payment link copied to clipboard.');
                    } catch {
                      setError('Copy failed — please copy manually from the input box.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] bg-[var(--rca-card)] px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>{copiedPaymentUrl ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              {createdPaymentSummary.portalUrl !== createdPaymentSummary.paymentUrl && (
                <p className="text-[11px] text-[var(--rca-ink-muted)] break-all">
                  Portal &amp; UPI Page:{' '}
                  <a
                    href={createdPaymentSummary.portalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-[var(--rca-gold-text)]"
                  >
                    {createdPaymentSummary.portalUrl}
                  </a>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                {createdPaymentSummary.customerEmail && (
                  <a
                    href={`mailto:${encodeURIComponent(createdPaymentSummary.customerEmail)}?subject=${encodeURIComponent(
                      `Payment Link Ready (${createdPaymentSummary.orderRef}) — Richa Chandrawanshi Arts`
                    )}&body=${encodeURIComponent(
                      `Namaste ${createdPaymentSummary.customerName},\n\nYour payment request for ${createdPaymentSummary.orderRef} (₹${createdPaymentSummary.amountInr.toLocaleString(
                        'en-IN'
                      )}) is ready.\n\nComplete payment here:\n${createdPaymentSummary.paymentUrl}\n\nWarm regards,\nRicha Chandrawanshi Arts`
                    )}`}
                    className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em] hover:border-[var(--rca-gold)]"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    <span>Send via Email App</span>
                  </a>
                )}
                {buildWhatsAppHref(
                  createdPaymentSummary.whatsappNumber,
                  `Namaste ${createdPaymentSummary.customerName}, your payment link for ${createdPaymentSummary.orderRef} (₹${createdPaymentSummary.amountInr.toLocaleString(
                    'en-IN'
                  )}) is ready:\n${createdPaymentSummary.paymentUrl}`
                ) && (
                  <a
                    href={
                      buildWhatsAppHref(
                        createdPaymentSummary.whatsappNumber,
                        `Namaste ${createdPaymentSummary.customerName}, your payment link for ${createdPaymentSummary.orderRef} (₹${createdPaymentSummary.amountInr.toLocaleString(
                          'en-IN'
                        )}) is ready:\n${createdPaymentSummary.paymentUrl}`
                      ) || '#'
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 border border-[#25D366]/60 bg-[#19281E] text-white px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    <span>WhatsApp Link</span>
                  </a>
                )}
              </div>

              <div className="flex gap-2">
                <a
                  href={`/pay/${createdPaymentSummary.orderRef}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 border border-[var(--rca-border-strong)] px-3 py-2 font-ui text-[10px] uppercase tracking-[0.12em]"
                >
                  <span>Open Pay Page</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  onClick={() => setCreatedPaymentSummary(null)}
                  className="rca-btn-primary px-4 py-2 text-xs"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {data && (
        <CloudMediaPickerModal
          open={cloudPickerField !== null}
          onClose={() => setCloudPickerField(null)}
          mediaAssets={data.mediaAssets || []}
          accept={
            cloudPickerField?.kind === 'heroVideo' ||
            cloudPickerField?.kind === 'reelVideo' ||
            cloudPickerField?.kind === 'existingReelVideo'
              ? 'video'
              : 'image'
          }
          uploadFolder={
            cloudPickerField?.kind === 'heroVideo' || cloudPickerField?.kind === 'heroPoster'
              ? 'hero-media'
              : cloudPickerField?.kind === 'reelVideo' ||
                cloudPickerField?.kind === 'reelThumb' ||
                cloudPickerField?.kind === 'existingReelVideo' ||
                cloudPickerField?.kind === 'existingReelThumb'
              ? 'reels'
              : 'catalogue'
          }
          onUploadMedia={uploadViaGoogleDriveApi}
          onDeleteMedia={deleteMediaViaGoogleDriveApi}
          onSelect={(asset) => {
            if (!cloudPickerField) return;
            if (cloudPickerField.kind === 'heroVideo') {
              setData({
                ...data,
                siteSettings: { ...data.siteSettings, heroVideoUrl: asset.url },
              });
              setSettingsDirty(true);
              notify('Hero video selected from Cloud. Click Save Hero Settings.');
            } else if (cloudPickerField.kind === 'heroPoster') {
              setData({
                ...data,
                siteSettings: { ...data.siteSettings, heroVideoPoster: asset.url },
              });
              setSettingsDirty(true);
              notify('Hero poster selected from Cloud. Click Save Hero Settings.');
            } else if (cloudPickerField.kind === 'brandLogo') {
              setData({
                ...data,
                siteSettings: { ...data.siteSettings, brandLogoUrl: asset.url },
              });
              setLiveBranding((prev) => ({ ...prev, brandLogoUrl: asset.url }));
              setSettingsDirty(true);
              notify('Brand logo selected from Cloud. Click Save Site Settings.');
            } else if (cloudPickerField.kind === 'artistPhoto') {
              setData({
                ...data,
                siteSettings: {
                  ...data.siteSettings,
                  about: { ...data.siteSettings.about, adminPhotoUrl: asset.url },
                },
              });
              setSettingsDirty(true);
              notify('Artist portrait selected from Cloud. Click Save Admin Profile.');
            } else if (cloudPickerField.kind === 'reelVideo') {
              setNewReelVideoUrl(asset.url);
              notify('Reel video selected from Cloud.');
            } else if (cloudPickerField.kind === 'reelThumb') {
              setNewReelThumb(asset.url);
              notify('Reel poster thumbnail selected from Cloud.');
            } else if (cloudPickerField.kind === 'existingReelVideo') {
              const next = data.siteSettings.reels.map((r) =>
                r.id === cloudPickerField.reelId ? { ...r, videoUrl: asset.url } : r
              );
              setData({
                ...data,
                siteSettings: { ...data.siteSettings, reels: next },
              });
              setSettingsDirty(true);
              notify('Reel video selected from Cloud. Click Save Reels.');
            } else if (cloudPickerField.kind === 'existingReelThumb') {
              const next = data.siteSettings.reels.map((r) =>
                r.id === cloudPickerField.reelId ? { ...r, thumbnailUrl: asset.url } : r
              );
              setData({
                ...data,
                siteSettings: { ...data.siteSettings, reels: next },
              });
              setSettingsDirty(true);
              notify('Reel poster selected from Cloud. Click Save Reels.');
            } else if (cloudPickerField.kind === 'visualizerItem') {
              const next = [...(data.siteSettings.visualizerItems || [])];
              if (next[cloudPickerField.index]) {
                next[cloudPickerField.index] = {
                  ...next[cloudPickerField.index],
                  imageUrl: asset.url,
                };
                setData({
                  ...data,
                  siteSettings: { ...data.siteSettings, visualizerItems: next },
                });
                setSettingsDirty(true);
                notify('Visualizer image selected from Cloud. Click Save Visualizer.');
              }
            }
          }}
        />
      )}

      {/* Admin-Only Permanent Delete Confirmation + Final Re-Alert Modal */}
      {deleteTarget && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="rca-delete-modal-title"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={closeDeleteModal}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-red-500/50 bg-[var(--rca-card)] p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/40 bg-red-500/10 px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.16em] text-[var(--rca-danger)] font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {deleteStep === 1 ? 'Admin Only · Delete Warning' : 'Final Re-Alert · Permanent Delete'}
                </span>
                <h2
                  id="rca-delete-modal-title"
                  className="font-display text-2xl sm:text-3xl text-[var(--rca-ink)]"
                >
                  {deleteTarget.kind === 'enquiry'
                    ? 'Delete Catalogue Enquiry?'
                    : deleteTarget.kind === 'workshop_registration'
                    ? 'Delete Workshop Registration?'
                    : `Delete Order ${deleteTarget.record.orderRef}?`}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deletingRecord}
                aria-label="Close delete dialog"
                className="p-1.5 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {deleteTarget.kind === 'enquiry' ? (
              <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 text-xs space-y-1.5">
                <p>
                  <strong>Customer:</strong> {deleteTarget.record.customerName}
                </p>
                <p>
                  <strong>Contact:</strong> {deleteTarget.record.whatsappNumber}
                  {deleteTarget.record.email ? ` · ${deleteTarget.record.email}` : ''}
                </p>
                <p>
                  <strong>Status:</strong> {deleteTarget.record.status.replace(/_/g, ' ')}
                </p>
                {deleteTarget.record.items.length > 0 && (
                  <p>
                    <strong>Items:</strong>{' '}
                    {deleteTarget.record.items
                      .map((i) => `${i.artworkName} (${i.sizeInches}) ×${i.quantity}`)
                      .join(', ')}
                  </p>
                )}
                {deleteTarget.record.linkedOrderRef && (
                  <p className="pt-1 font-medium text-amber-700">
                    Note: Linked order {deleteTarget.record.linkedOrderRef} will remain untouched
                    unless deleted separately.
                  </p>
                )}
              </div>
            ) : deleteTarget.kind === 'workshop_registration' ? (
              <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 text-xs space-y-1.5">
                <p>
                  <strong>Participant:</strong> {deleteTarget.record.customerName}
                </p>
                <p>
                  <strong>Workshop:</strong> {deleteTarget.record.eventTitle} (
                  {deleteTarget.record.workshopType})
                </p>
                <p>
                  <strong>Contact:</strong> {deleteTarget.record.whatsappNumber}
                  {deleteTarget.record.email ? ` · ${deleteTarget.record.email}` : ''}
                </p>
                <p>
                  <strong>Status:</strong> {deleteTarget.record.status}
                </p>
                {deleteTarget.record.linkedOrderRef && (
                  <p className="pt-1 font-medium text-amber-700">
                    Note: Linked order {deleteTarget.record.linkedOrderRef} will remain untouched
                    unless deleted separately.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] p-4 text-xs space-y-1.5">
                <p>
                  <strong>Order Ref:</strong> {deleteTarget.record.orderRef}
                </p>
                <p>
                  <strong>Customer:</strong> {deleteTarget.record.customerName} ·{' '}
                  {deleteTarget.record.whatsappNumber}
                </p>
                <p>
                  <strong>Total / Paid / Due:</strong> ₹
                  {deleteTarget.record.totalInr.toLocaleString('en-IN')} / ₹
                  {deleteTarget.record.paidAmountInr.toLocaleString('en-IN')} / ₹
                  {deleteTarget.record.outstandingInr.toLocaleString('en-IN')}
                </p>
                <p>
                  <strong>Payments Recorded:</strong> {deleteTarget.record.payments.length} (will
                  also be removed with audit history)
                </p>
                {deleteTarget.record.paidAmountInr > 0 && (
                  <p className="pt-1 font-semibold text-[var(--rca-danger)]">
                    Caution: This order shows ₹
                    {deleteTarget.record.paidAmountInr.toLocaleString('en-IN')} already paid.
                    Make sure you have exported/saved your records first.
                  </p>
                )}
              </div>
            )}

            {deleteStep === 1 ? (
              <div className="space-y-4">
                <label className="flex items-start gap-2.5 text-xs text-[var(--rca-ink-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={deleteAckChecked}
                    onChange={(e) => setDeleteAckChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-red-600"
                  />
                  <span>
                    I understand this{' '}
                    {deleteTarget.kind === 'workshop_registration'
                      ? 'workshop registration'
                      : deleteTarget.kind}{' '}
                    will be permanently deleted from the database and cannot be recovered.
                  </span>
                </label>

                {deleteTarget.kind === 'order' && (
                  <div className="space-y-1">
                    <label
                      htmlFor="rca-delete-order-ref"
                      className="block font-ui text-[10px] uppercase tracking-[0.14em] text-[var(--rca-ink-muted)]"
                    >
                      Type <strong>{deleteTarget.record.orderRef}</strong> to confirm
                    </label>
                    <input
                      id="rca-delete-order-ref"
                      value={deleteRefInput}
                      onChange={(e) => setDeleteRefInput(e.target.value)}
                      placeholder={deleteTarget.record.orderRef}
                      className="w-full border border-[var(--rca-border-strong)] px-3 py-2 text-xs"
                    />
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={closeDeleteModal}
                    className="rca-btn-secondary px-5 py-2.5 text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={
                      !deleteAckChecked ||
                      (deleteTarget.kind === 'order' &&
                        deleteRefInput.trim().toUpperCase() !==
                          deleteTarget.record.orderRef.toUpperCase())
                    }
                    onClick={() => setDeleteStep(2)}
                    className="inline-flex items-center gap-1.5 border border-red-600 bg-red-600 px-5 py-2.5 font-ui text-xs uppercase tracking-[0.14em] text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-700 transition-colors"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Continue to Final Alert</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-red-600/60 bg-red-500/12 p-4 text-xs text-[var(--rca-danger)] space-y-1">
                  <p className="font-semibold uppercase tracking-[0.1em]">
                    Are you 100% sure? This is your final warning.
                  </p>
                  <p>
                    Clicking &ldquo;Yes, Permanently Delete&rdquo; will immediately erase{' '}
                    <strong>
                      {deleteTarget.kind === 'order'
                        ? deleteTarget.record.orderRef
                        : deleteTarget.kind === 'workshop_registration'
                        ? `${deleteTarget.record.customerName}'s workshop registration`
                        : `${deleteTarget.record.customerName}'s enquiry`}
                    </strong>{' '}
                    and cannot be undone.
                  </p>
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={deletingRecord}
                    onClick={() => setDeleteStep(1)}
                    className="rca-btn-secondary px-5 py-2.5 text-xs"
                  >
                    Go Back
                  </button>
                  <button
                    type="button"
                    disabled={deletingRecord}
                    onClick={handleConfirmDeleteRecord}
                    className="inline-flex items-center gap-1.5 border border-red-700 bg-red-700 px-5 py-2.5 font-ui text-xs uppercase tracking-[0.14em] text-white disabled:opacity-50 hover:bg-red-800 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>
                      {deletingRecord ? 'Deleting...' : 'Yes, Permanently Delete'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Generic Re-Asking Confirmation Modal for Admin Dashboard Changes */}
      {confirmAction && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="rca-confirm-action-title"
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => {
            if (!runningConfirmAction) setConfirmAction(null);
          }}
        >
          <div
            className={`w-full max-w-md rounded-2xl border bg-[var(--rca-card)] p-6 shadow-2xl space-y-4 ${
              confirmAction.tone === 'danger'
                ? 'border-red-500/50'
                : 'border-[var(--rca-gold)]/60'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.16em] font-semibold ${
                    confirmAction.tone === 'danger'
                      ? 'border-red-500/40 bg-red-500/10 text-[var(--rca-danger)]'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-600'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Confirm Action
                </span>
                <h2
                  id="rca-confirm-action-title"
                  className="font-display text-2xl text-[var(--rca-ink)]"
                >
                  {confirmAction.title}
                </h2>
              </div>
              <button
                type="button"
                disabled={runningConfirmAction}
                onClick={() => setConfirmAction(null)}
                aria-label="Close confirmation dialog"
                className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs text-[var(--rca-ink-secondary)] leading-relaxed">
              {confirmAction.message}
            </p>

            <div className="flex justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={runningConfirmAction}
                onClick={() => setConfirmAction(null)}
                className="rca-btn-secondary px-4 py-2 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={runningConfirmAction}
                onClick={async () => {
                  setRunningConfirmAction(true);
                  try {
                    await confirmAction.onConfirm();
                    setConfirmAction(null);
                  } finally {
                    setRunningConfirmAction(false);
                  }
                }}
                className={
                  confirmAction.tone === 'danger'
                    ? 'inline-flex items-center gap-1.5 border border-red-600 bg-red-600 px-5 py-2 font-ui text-xs uppercase tracking-[0.14em] text-white hover:bg-red-700 disabled:opacity-50'
                    : 'rca-btn-primary px-5 py-2 text-xs disabled:opacity-50'
                }
              >
                {runningConfirmAction
                  ? 'Saving...'
                  : confirmAction.confirmLabel || 'Confirm & Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Automatic Cloud (Google Drive) Connection Gate Modal */}
      {cloudGateOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="rca-cloud-gate-title"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={handleCloseCloudGate}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--rca-gold)]/70 bg-[var(--rca-card)] p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--rca-gold)]/45 bg-[var(--rca-gold-tint)] text-[var(--rca-gold-text)]">
                  <Cloud className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 font-ui text-[10px] uppercase tracking-[0.14em] text-amber-600 font-semibold">
                    Cloud Setup Required
                  </span>
                  <h2
                    id="rca-cloud-gate-title"
                    className="font-display text-2xl text-[var(--rca-ink)]"
                  >
                    Connect Cloud Storage First
                  </h2>
                </div>
              </div>
              <button
                type="button"
                disabled={cloudGateConnecting}
                onClick={handleCloseCloudGate}
                aria-label="Close cloud connection prompt"
                className="p-1 text-[var(--rca-ink-muted)] hover:text-[var(--rca-ink)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-[var(--rca-ink-secondary)]">
              {cloudGateReason ||
                'Connect Google Drive Cloud Storage before uploading any hero video, artwork image, workshop banner, logo, or reel.'}
            </p>

            {pendingUploadRef.current && (
              <div className="rounded-xl border border-[var(--rca-border)] bg-[var(--rca-canvas-warm)] px-3.5 py-2.5 text-xs text-[var(--rca-ink)]">
                <span className="font-ui text-[10px] uppercase tracking-[0.12em] text-[var(--rca-gold-text)] block mb-0.5">
                  Queued Upload (starts automatically after connecting)
                </span>
                <span className="font-medium break-all">
                  {pendingUploadRef.current.file.name}
                </span>
              </div>
            )}

            {cloudGateError && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-[var(--rca-danger)]">
                {cloudGateError}
              </p>
            )}

            <div className="flex flex-wrap justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={cloudGateConnecting}
                onClick={handleCloseCloudGate}
                className="rca-btn-secondary rounded-xl px-4 py-2.5 text-xs"
              >
                {pendingUploadRef.current ? 'Cancel Upload' : 'Later'}
              </button>
              <button
                type="button"
                disabled={cloudGateConnecting}
                onClick={handleConnectFromCloudGate}
                className="rca-btn-primary rounded-xl px-5 py-2.5 text-xs disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${cloudGateConnecting ? 'animate-spin' : ''}`}
                />
                <span>
                  {cloudGateConnecting
                    ? 'Connecting Cloud...'
                    : pendingUploadRef.current
                    ? 'Connect & Upload Now'
                    : 'Connect Cloud Now'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom-Right Admin Menu Button */}
      <button
        type="button"
        onClick={() => setSidebarOpen((v) => !v)}
        aria-label={sidebarOpen ? 'Close admin menu' : 'Open admin menu'}
        className="lg:hidden fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full border border-[#DFC072] bg-[#111111] px-4 py-3 text-white shadow-2xl"
      >
        {sidebarOpen ? (
          <X className="h-4 w-4 text-[#DFC072]" />
        ) : (
          <Menu className="h-4 w-4 text-[#DFC072]" />
        )}
        <span className="font-ui text-[11px] uppercase tracking-[0.16em]">
          {sidebarOpen ? 'Close' : 'Menu'}
        </span>
      </button>
    </div>
  );
}
