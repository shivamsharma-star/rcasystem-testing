# Richa Chandrawanshi Arts (RCA) — Implementation Plan & Data Gaps

## 1. Architecture Summary (Scoped Next.js + Firebase + Razorpay)

- **Framework**: Next.js 15/16 (App Router, TypeScript, Tailwind CSS) in root `D:\projects\RCA`.
- **Rendering & SEO**: Server-rendered & ISR pages (`sitemap.xml`, `robots.txt`, Open Graph, canonical URLs, JSON-LD `Organization`, `Product`, `Article`, `Event`).
- **Authentication**:
  - Firebase Auth with **Google Sign-In** (`GoogleAuthProvider`) AND **Google One Tap** (`accounts.google.com/gsi/client` -> Firebase `signInWithCredential`).
  - Customers can sign in on public pages (One Tap + button) to prefill/track enquiries; Studio staff (`owner` / `editor` custom claims or configured `ADMIN_EMAILS`) access `/admin`.
- **Backend & Persistence**:
  - Firestore (via Firebase Client SDK for public reads / auth, Firebase Admin SDK in Next.js Route Handlers `/api/...` for privileged mutations, order creation, Razorpay integration, webhook verification, and audit logging).
  - Automatic **local seeded fallback store** (in-memory / JSON-backed dev mode) when Firebase Admin/Client environment variables are not yet configured, so the entire app renders and operates out of the box.
- **Payments**:
  - Razorpay Payment Links + Dynamic UPI QR via server-side `/api/payments/razorpay/*` (secrets strictly server-only).
  - Webhook verification at `/api/webhooks/razorpay` (`X-Razorpay-Signature` HMAC-SHA256, idempotent event deduplication, transactional `paidAmount`/`outstanding`/`status` recomputation).
  - Manual UPI QR (`upi://pay?pa=<VPA>&pn=RCA&am=<amt>&tn=<orderRef>`) with customer UTR + screenshot upload -> `manual_review` -> admin approval (`paid`, `"manually verified"`).

---

## 2. Milestones

1. **Plan & Gap Register** — Document milestones, file tree, and flagged missing studio data (`docs/PLAN.md`).
2. **Design Tokens & Next.js Foundation** — Configure `next.config`, Tailwind CSS, centralized tokens (`src/styles/tokens.ts`, `globals.css`), 3-font setup (`Cormorant Garamond`, `Jost`, `Inter`), accessible contrast & reduced-motion utilities.
3. **Firebase Rules, Auth (Google + One Tap), Data Model & Seed** — `firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json`, TypeScript schema (`src/types/rca.ts`), canonical catalogue seed (`src/data/seed.ts`), Firebase client/admin wrappers (`src/lib/firebase/*`), and standalone seed script (`firebase/seed.ts`).
4. **Public Catalogue & Order Request** — Dynamic Firestore-driven header/navigation, Home page, Group/Theme pages, Artwork detail page (zoom gallery, variants, cross-links, coming soon logic), Bespoke/Installations expandable views, `/order-request` (all RCA fields + pincode lookup + multi-item + upload).
5. **Workshops, Journal, About, Contact & Legal** — 3-type Workshops (Private/Online/Offline, calendar + city filter, auto-archive past events), Journal + Article JSON-LD, About Richa + rotating brand logos, Contact, Legal pages, Unsubscribe flow.
6. **Payments, Webhooks & Studio Admin (`/admin`)** — `/pay/[orderRef]`, Razorpay Link/QR APIs, Webhook handler + unit tests, `/admin` dashboard (Orders, Enquiries, Catalogue, Workshops, Journal, Homepage/Launch Manager, Subscribers, Users/Roles, Audit Log, CSV export).
7. **SEO, Analytics & Documentation** — `sitemap.ts`, `robots.ts`, GA4 consent banner & custom event tracker, `README.md`, `docs/ADMIN_GUIDE.md`, `docs/HANDOVER_CHECKLIST.md`.
8. **Verification & QA** — Unit tests (webhook HMAC verification, order total & balance math, pincode validation), TypeScript & Next.js production build, live browser verification at `360px`, `768px`, `1024px`, and `1440px`.

---

## 3. Target File Structure

```text
D:\projects\RCA\
├── firebase/
│   ├── firestore.rules
│   ├── storage.rules
│   ├── firestore.indexes.json
│   └── seed.ts
├── docs/
│   ├── PLAN.md
│   ├── ADMIN_GUIDE.md
│   └── HANDOVER_CHECKLIST.md
├── public/
│   └── images/               # Curated SVG/editorial placeholders until RCA shoots are uploaded
├── src/
│   ├── app/
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── page.tsx
│   │   ├── sitemap.ts
│   │   ├── robots.ts
│   │   ├── collections/[groupSlug]/page.tsx
│   │   ├── collections/[groupSlug]/[themeSlug]/page.tsx
│   │   ├── artworks/[slug]/page.tsx
│   │   ├── coming-soon/[slug]/page.tsx
│   │   ├── workshops/page.tsx
│   │   ├── journal/page.tsx
│   │   ├── journal/[slug]/page.tsx
│   │   ├── about/page.tsx
│   │   ├── contact/page.tsx
│   │   ├── order-request/page.tsx
│   │   ├── pay/[orderRef]/page.tsx
│   │   ├── unsubscribe/page.tsx
│   │   ├── legal/[slug]/page.tsx
│   │   ├── admin/page.tsx
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── catalogue/route.ts
│   │       ├── enquiries/route.ts
│   │       ├── subscribers/route.ts
│   │       ├── workshops/register/route.ts
│   │       ├── orders/[orderRef]/route.ts
│   │       ├── payments/razorpay/route.ts
│   │       ├── payments/manual-upi/route.ts
│   │       ├── webhooks/razorpay/route.ts
│   │       └── admin/[resource]/route.ts
│   ├── components/
│   │   ├── auth/             # GoogleSignInButton, GoogleOneTap, AuthProvider
│   │   ├── layout/           # Header (Firestore-driven nav), Footer, ConsentBanner
│   │   ├── catalogue/        # ArtworkCard, ArtworkGallery, VariantSelector, ComingSoonView
│   │   ├── home/             # Hero, Bestsellers, FeaturedThemes, ReelsStrip, BrandLogos
│   │   ├── forms/            # OrderRequestForm, ContactForm, NotifyMeForm
│   │   ├── workshops/        # WorkshopsExplorer (Calendar + City Filter + Private Tiers)
│   │   ├── payments/         # PaymentPortal (/pay/[orderRef] client)
│   │   └── admin/            # AdminWorkspace (all studio modules)
│   ├── data/
│   │   ├── seed.ts           # Canonical RCA groups, themes, artworks, workshops, journal
│   │   └── pincodes.ts       # Indian pincode prefix/region auto-suggest helper
│   ├── lib/
│   │   ├── firebase/         # client.ts, admin.ts, repository.ts (Firestore + fallback)
│   │   ├── payments/         # calculations.ts, razorpay.ts, upi.ts
│   │   ├── analytics.ts      # GA4 events (enquire_click, whatsapp_click, etc.)
│   │   └── validators.ts     # Zod schemas
│   ├── styles/
│   │   └── tokens.ts         # Centralized RCA gallery design tokens
│   └── types/
│       └── rca.ts            # Full TypeScript domain types
├── tests/
│   ├── payments.test.ts
│   └── validators.test.ts
├── .env.example
├── package.json
└── README.md
```

---

## 4. Flagged Open Questions & Missing Studio Data (Not Invented)

Per studio rules, the following values are intentionally left blank, `draft`, or flagged `"TBD"` in the seed until provided by Richa Chandrawanshi Arts:

1. **Master Size Dimensions (8 slots)**: Exact inch dimensions (`W x H` or `Diameter`) for the 8 master sizes (e.g., Lotus Pond Signature 7 sizes, Intricate 7 sizes, Padma Vana 4 sizes) are left blank/TBD.
2. **Prices & Advance Percentages**: All artwork/variant prices are `null` (`showPrice: false`) and render as *"Price on enquiry"*.
3. **Unconfirmed / In-Progress Items**:
   - *The Divine Collection* (`Divine Gaze / Devi`, `The Eternal / Shiva`, single panel / triptych) is seeded as `status: 'draft'` (title unconfirmed, hidden from public catalogue).
   - *Wall Installations — Floral Wall* is seeded as `status: 'draft'` (in development, hidden from public catalogue).
   - *Texture Art* is seeded as `status: 'coming_soon'` with `launchAt: null` (no countdown shown).
4. **Private Workshop Minimum Billing & Online/Offline Schedules**: Seeded with editable blank/placeholder amounts (`null`) and sample upcoming slots clearly marked for studio confirmation in `/admin`.
5. **Legal Copy & Bio/Press Assets**: Privacy, Terms, Shipping/Delivery, and Refund pages include structured RCA policy scaffolds marked `[Studio Legal Text Pending]` where full legal copy from RCA should be pasted.
6. **Photography, Video, Reels & Brand Logos**: Clean gallery visual placeholders are used so all layouts work without broken images; replace with high-resolution studio assets in Firebase Storage via `/admin`.
7. **Live Credentials Required for Production**: Firebase project config, Google OAuth Client ID (for One Tap), Razorpay Key ID / Secret / Webhook Secret, Studio UPI VPA, and Staff admin emails.
