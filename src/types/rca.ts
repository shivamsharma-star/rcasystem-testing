export type EntityStatus = 'draft' | 'coming_soon' | 'live' | 'hidden' | 'archived';

export type CustomerActionType = 'enquiry' | 'consultation';

export interface LaunchConfig {
  launchAt: string | null; // ISO string in IST (+05:30) or null if unscheduled
  countdown: boolean;
  teaserMedia: string[];
  teaserCopy: string;
  ribbon: string;
  homeFeature: boolean;
  notifyOptIn: boolean;
  autoPublish: boolean;
}

export interface SeoFields {
  title?: string;
  description?: string;
}

export interface MasterSize {
  id: string;
  slotIndex: number; // 1..8
  label: string;
  dimensionsInches: string | null; // e.g. "24 x 36 in" or null if TBD
  widthInches: number | null;
  heightInches: number | null;
  notes?: string;
  active: boolean;
}

export interface GroupRecord {
  id: string;
  slug: string;
  name: string;
  navGroup?: 'collections' | 'top_level';
  description: string;
  heroImage: string;
  order: number;
  defaultAction: CustomerActionType;
  status: EntityStatus;
  seo?: SeoFields;
}

export interface ThemeRecord {
  id: string;
  groupId: string;
  groupSlug: string;
  slug: string;
  name: string;
  subtitle?: string;
  description: string;
  coverImage: string;
  order: number;
  status: EntityStatus;
  launch: LaunchConfig;
  seo?: SeoFields;
}

export interface SubtypeRecord {
  id: string;
  slug: string;
  name: string;
  groupSlug?: string;
  themeId?: string;
  description?: string;
  imageUrl?: string;
  order: number;
  status: EntityStatus;
}

export interface ArtworkVariant {
  id: string;
  artworkId: string;
  name: string; // e.g. "Signature — Size 1", "Classic Moon", "Single Panel"
  variationGroup?: string; // e.g. "Signature", "Intricate", "Padma Vana"
  sizeId?: string | null;
  sizeInches: string | null; // INCHES ONLY, e.g. "24 x 36 in" or null when TBD
  priceInr: number | null; // null if not yet set
  availability: 'available' | 'made_to_order' | 'draft' | 'sold_out';
  leadTimeWeeks: string; // e.g. "8-10 weeks"
  order: number;
}

export interface ArtworkMediaItem {
  url: string;
  alt: string;
  kind: 'primary' | 'closeup' | 'mockup' | 'video';
}

export interface ArtworkRecord {
  id: string;
  slug: string;
  name: string;
  primaryGroupId: string;
  placements: string[]; // Group slugs, e.g. ['artistic-lighting', 'functional-art']
  themeId: string;
  themeSlug: string;
  subtypeId?: string;
  subtypeName?: string;
  variationLabel?: string;
  shortDescription: string;
  essay: string;
  materialFinish: string;
  media: ArtworkMediaItem[];
  showPrice: boolean;
  defaultAction: CustomerActionType;
  bestseller: boolean;
  featuredOrder: number;
  relatedArtworkIds: string[];
  status: EntityStatus;
  launch: LaunchConfig;
  variants: ArtworkVariant[];
  seo?: SeoFields;
}

export interface CustomCategoryRecord {
  id: string;
  groupSlug: string;
  slug: string;
  title: string;
  subtitle?: string;
  description: string;
  highlights: string[];
  gallery: ArtworkMediaItem[];
  exploreHref?: string;
  showOnCustomPage?: boolean;
  order: number;
  status: EntityStatus;
}

export type WorkshopType = 'private' | 'online' | 'offline';

export interface PrivateWorkshopTier {
  size: 'small' | 'medium' | 'large';
  label: string;
  participantRange: string;
  minimumBillingInr: number | null;
  notes: string;
}

export interface WorkshopFaq {
  question: string;
  answer: string;
}

export interface WorkshopFormatCard {
  key: WorkshopType;
  subtitle: string;
  title: string;
  description: string;
}

export interface WorkshopConfig {
  pageEyebrow?: string;
  pageTitle?: string;
  pageSubtitle?: string;
  formatCards?: WorkshopFormatCard[];
  privateSectionEyebrow?: string;
  privateSectionTitle?: string;
  privateCtaLabel?: string;
  faqTitle?: string;
  privateThemes: string[];
  privateTiers: PrivateWorkshopTier[];
  offers: {
    id: string;
    title: string;
    terms: string;
    active: boolean;
  }[];
  faqs: WorkshopFaq[];
}

export interface WorkshopEventRecord {
  id: string;
  title: string;
  type: WorkshopType;
  theme: string;
  date: string; // YYYY-MM-DD (IST) — mirrors startDate for backward compatibility
  startDate?: string; // YYYY-MM-DD (IST)
  endDate?: string | null; // YYYY-MM-DD (IST), optional; defaults to startDate for 1-day sessions
  startTime: string; // e.g. "11:00"
  endTime: string; // e.g. "14:00"
  feeInr: number | null;
  description: string;
  city: string;
  venue: string;
  status: EntityStatus;
  seatsNote?: string;
  coverImage?: string;
}

export interface CityRecord {
  id: string;
  name: string;
  state: string;
  active: boolean;
}

export interface JournalMediaItem {
  url: string;
  alt: string;
  kind: 'image' | 'video';
}

export interface JournalPostRecord {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string;
  coverAlt: string;
  media?: JournalMediaItem[];
  category: string;
  publishedAt: string; // YYYY-MM-DD
  author: string;
  status: EntityStatus;
  seo: SeoFields;
}

export type WorkshopRegistrationStatus = 'new' | 'contacted' | 'confirmed' | 'cancelled';

export type RuntimeFieldType =
  | 'text'
  | 'textarea'
  | 'select'
  | 'number'
  | 'date'
  | 'time'
  | 'email'
  | 'tel';

export type RuntimeFormTarget = 'workshop' | 'enquiry' | 'contact';

export interface CustomFormField {
  id: string;
  key?: string;
  label: string;
  type: RuntimeFieldType;
  placeholder?: string;
  options?: string[];
  required: boolean;
  active: boolean;
  order: number;
  isCore?: boolean;
  helperText?: string;
}

export interface WorkshopRegistrationRecord {
  id: string;
  userId?: string | null;
  eventId: string;
  eventTitle: string;
  workshopType: WorkshopType;
  city: string;
  eventDate: string;
  customerName: string;
  email: string;
  whatsappNumber: string;
  location?: string;
  preferredDate?: string;
  preferredTime?: string;
  notes: string;
  customAnswers?: Record<string, string>;
  status: WorkshopRegistrationStatus;
  linkedOrderRef?: string | null;
  createdAt: string;
}

export type ContactMessageStatus = 'new' | 'replied' | 'archived';

export interface ContactMessageRecord {
  id: string;
  userId?: string | null;
  customerName: string;
  email: string;
  whatsappNumber: string;
  subject: string;
  message: string;
  customAnswers?: Record<string, string>;
  emailSent?: boolean;
  emailStatus?: string;
  status: ContactMessageStatus;
  createdAt: string;
}

export interface BrandLogoItem {
  id: string;
  name: string;
  category: string;
  logoTextOrUrl: string;
  description?: string;
  projectUrl?: string;
  order: number;
  active: boolean;
}

export interface InstagramReelItem {
  id: string;
  title: string;
  caption: string;
  reelUrl: string;
  videoUrl?: string | null;
  thumbnailUrl: string;
  order: number;
  active: boolean;
}

export interface AtelierProcessStage {
  step: string;
  title: string;
  subtitle: string;
  description: string;
  meta: string;
}

export interface PaymentSettings {
  upiVpa: string;
  upiName: string;
}

export interface RazorpayRuntimeConfig {
  keyId: string;
  keySecret: string;
  webhookSecret?: string;
  mode?: 'test' | 'live';
  enabled?: boolean;
  updatedAt: string;
  updatedBy?: string;
}

export interface NotificationSettings {
  fcmEnabled: boolean;
  notifyOnNewUser: boolean;
  notifyOnEveryLogin: boolean;
  notifyOnNewSubmission: boolean;
  notifyOnPayment?: boolean;
  emailAdminOnNewEnquiry?: boolean;
  emailAdminOnNewWorkshop?: boolean;
  emailAdminOnNewContact?: boolean;
  emailAdminOnPayment?: boolean;
  emailUserWelcomeOnFirstSignIn?: boolean;
  emailUserOnOrderCreated?: boolean;
  emailUserOnPaymentLink?: boolean;
  emailUserOnPaymentVerified?: boolean;
}

export interface AdminNotificationRecord {
  id: string;
  kind: 'new_user' | 'user_login' | 'new_submission' | 'test';
  title: string;
  body: string;
  link?: string;
  actorEmail?: string;
  read: boolean;
  createdAt: string;
}

export interface EmailLogRecord {
  id: string;
  mode: 'single' | 'bulk';
  recipients: string[];
  subject: string;
  sentCount: number;
  status: string;
  sentBy: string;
  createdAt: string;
}

export interface VisualizerMoodItem {
  id: 'daylight' | 'warm' | 'evening';
  label: string;
  note: string;
}

export interface VisualizerMediumItem {
  id: string;
  label: string;
  title: string;
  imageUrl: string;
  href: string;
  ctaLabel?: string;
}

export interface SiteSettingsHome {
  useDefaultSettingsRule?: boolean;
  useHardcodedAbout?: boolean;
  useHardcodedReels?: boolean;
  useHardcodedJournalCopy?: boolean;
  useHardcodedHero?: boolean;
  useHardcodedVisualizer?: boolean;
  useHardcodedCustomArtworks?: boolean;
  useHardcodedCatalogue?: boolean;
  brandName: string;
  brandTagline: string;
  brandLogoUrl?: string | null;
  announcementBarText: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaLabel: string;
  heroCtaHref: string;
  heroSecondaryCtaLabel: string;
  heroSecondaryCtaHref: string;
  heroHighlights: string[];
  heroImage: string;
  heroVideoUrl?: string | null;
  heroVideoPoster?: string | null;
  heroAtelierLabel: string;
  heroAtelierLinkText: string;
  heroAtelierLinkHref: string;
  bestsellersEyebrow: string;
  bestsellersTitle: string;
  ethosEyebrow: string;
  ethosQuote: string;
  ethosAttribution: string;
  themesEyebrow: string;
  themesTitle: string;
  visualizerEyebrow: string;
  visualizerTitle: string;
  visualizerMoods?: VisualizerMoodItem[];
  visualizerItems?: VisualizerMediumItem[];
  processEyebrow: string;
  processTitle: string;
  processStages: AtelierProcessStage[];
  journalEyebrow: string;
  journalTitle: string;
  journalPageEyebrow?: string;
  journalPageTitle?: string;
  journalPageSubtitle?: string;
  reelsEyebrow: string;
  reelsTitle: string;
  brandLogosTitle: string;
  footerDescription: string;
  footerNotice: string;
  customFormFields?: CustomFormField[];
  enquiryFormFields?: CustomFormField[];
  workshopFormFields?: CustomFormField[];
  contactFormFields?: CustomFormField[];
  notificationSettings?: NotificationSettings;
  paymentSettings?: PaymentSettings;
  bestsellerIds: string[];
  featuredThemeIds: string[];
  upcomingWorkshopBanner: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    subtitle: string;
    ctaLabel: string;
    ctaHref: string;
  };
  journalPreviewIds: string[];
  reels: InstagramReelItem[];
  brandLogos: BrandLogoItem[];
  about: {
    adminName?: string;
    adminTitle?: string;
    adminPhotoUrl?: string;
    adminSectionEyebrow?: string;
    bioParagraphs: string[];
    achievements: string[];
    mediaCoverage: { outlet: string; title: string; year: string; url?: string }[];
  };
  contact: {
    email: string;
    whatsappNumber: string;
    whatsappDisplay: string;
    instagramHandle: string;
    instagramUrl: string;
    facebookUrl?: string;
    studioCity: string;
    studioAddress?: string;
  };
  legal: Record<'privacy' | 'terms' | 'shipping' | 'refund', { title: string; updatedAt: string; body: string }>;
}

export interface SubscriberRecord {
  id: string;
  email: string;
  artworkOrThemeSlug?: string;
  consentGiven: boolean;
  status: 'active' | 'unsubscribed';
  createdAt: string;
  unsubscribedAt?: string;
}

export interface OrderRequestItem {
  artworkId: string;
  artworkName: string;
  themeName: string;
  variantId: string;
  sizeInches: string;
  quantity: number;
}

export interface EnquiryRecord {
  id: string;
  type: 'order_request' | 'consultation' | 'workshop' | 'contact';
  enquiryMode?: 'quick' | 'full';
  userId?: string | null;
  customerName: string;
  instagramId: string;
  whatsappNumber: string;
  email?: string;
  country?: string;
  deliveryName: string;
  deliveryAddress: string;
  pincode: string;
  city: string;
  state: string;
  deliveryPhone: string;
  mapCoordinates?: { lat: number; lng: number } | null;
  items: OrderRequestItem[];
  customizationNotes: string;
  expectedDeliveryDate: string;
  customAnswers?: Record<string, string>;
  referenceImageUrl?: string | null;
  consentGiven: boolean;
  status: 'new' | 'in_review' | 'converted_to_order' | 'archived';
  linkedOrderRef?: string | null;
  createdAt: string;
}

export type OrderStatus =
  | 'confirmed'
  | 'advance_paid'
  | 'paid'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export interface OrderLineItem {
  artworkId: string;
  artworkName: string;
  themeName: string;
  variantId: string;
  sizeInches: string;
  quantity: number;
  unitAmountInr: number;
  lineTotalInr: number;
}

export type PaymentMethod = 'razorpay_link' | 'razorpay_qr' | 'manual_upi' | 'both';
export type PaymentPurpose = 'advance' | 'balance' | 'full';
export type PaymentStatus = 'created' | 'pending' | 'manual_review' | 'paid' | 'failed' | 'expired';

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderRef: string;
  method: PaymentMethod;
  purpose: PaymentPurpose;
  amountInr: number;
  status: PaymentStatus;
  razorpayPaymentLinkId?: string | null;
  razorpayShortUrl?: string | null;
  razorpayOrderId?: string | null;
  razorpayQrId?: string | null;
  razorpayQrImageUrl?: string | null;
  razorpayPaymentId?: string | null;
  razorpayEventId?: string | null;
  upiUri?: string | null;
  utrNumber?: string | null;
  transactionTime?: string | null;
  payerUpiId?: string | null;
  screenshotUrl?: string | null;
  manuallyVerified?: boolean;
  verifiedByEmail?: string | null;
  verificationNote?: string | null;
  rejectedReason?: string | null;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditEntry {
  id: string;
  orderId: string;
  actorEmail: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface OrderRecord {
  id: string;
  orderRef: string; // RCA-YYYY-####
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
  items: OrderLineItem[];
  subtotalInr: number;
  shippingInr: number;
  discountInr: number;
  totalInr: number;
  paidAmountInr: number;
  outstandingInr: number;
  status: OrderStatus;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type StaffRole = 'owner' | 'editor' | 'customer';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  whatsappNumber?: string;
  instagramId?: string;
  defaultAddress?: {
    deliveryAddress?: string;
    pincode?: string;
    city?: string;
    state?: string;
  };
  favorites?: string[]; // Artwork IDs
  fcmTokens?: string[];
  isAdmin: boolean;
  role: StaffRole;
  welcomeEmailSent?: boolean;
  welcomeEmailStatus?: string;
  createdAt: string;
  lastLoginAt: string;
}

export interface MediaAssetRecord {
  id: string;
  driveFileId?: string | null;
  url: string;
  streamUrl?: string | null;
  webViewLink?: string | null;
  name: string;
  mimeType: string;
  sizeBytes: number;
  folder: string;
  storageProvider: 'google_drive';
  uploadedBy: string;
  createdAt: string;
}

export interface GoogleDriveRuntimeConfig {
  mode: 'oauth' | 'service_account' | 'session_token';
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiresAt?: number;
  connectedEmail?: string;
  clientEmail?: string;
  privateKey?: string;
  folderId?: string;
  updatedAt: string;
  updatedBy?: string;
}

export interface AdminDashboardCounts {
  enquiriesTotal: number;
  enquiriesNew: number;
  enquiriesOrderRequest: number;
  enquiriesConsultation: number;
  workshopRegistrationsTotal: number;
  workshopRegistrationsNew: number;
  contactMessagesTotal: number;
  contactMessagesNew: number;
  artworksTotal: number;
  artworksLive: number;
  artworksComingSoon: number;
  artworksDraft: number;
  usersTotal: number;
  mediaAssetsTotal: number;
}
