# Richa Chandrawanshi Arts (RCA) — Next.js + Firebase + Razorpay

Gallery-inspired catalogue, enquiry/commission portal, workshops hub, journal, studio admin (`/admin`), and hybrid Razorpay + UPI QR payment portal (`/pay/[orderRef]`) for **Richa Chandrawanshi Arts**.

> **Important**: RCA is **not** a shopping-cart store. Customers browse collections, submit an enquiry / order request (`/order-request`), the studio confirms the order in `/admin` (generating `RCA-YYYY-####`), and the customer pays via a verified Razorpay Payment Link, Dynamic UPI QR, or Manual UPI QR at `/pay/[orderRef]`.

---

## Architecture

- **Framework**: Next.js (App Router, TypeScript, Tailwind CSS)
- **Authentication**: Firebase Auth with **Google Sign-In** (`GoogleAuthProvider`) & **Google One Tap** (`accounts.google.com/gsi/client` -> `signInWithCredential`)
- **Database & Rules**: Cloud Firestore + Firebase Storage (`firebase/firestore.rules`, `firebase/storage.rules`, `firebase/firestore.indexes.json`)
- **Local Fallback**: When Firebase credentials are not yet set in `.env.local`, the app gracefully runs against a local seeded JSON store (`.rca-local-store.json`) so every page and admin module can be previewed immediately.
- **Payments**: Server-side Razorpay Payment Links + Dynamic UPI QR + `X-Razorpay-Signature` HMAC-SHA256 webhook (`/api/webhooks/razorpay`) + Manual UPI QR UTR/screenshot verification.

---

## Quick Start (Local Development)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and fill in Firebase, Google One Tap Client ID, and Razorpay keys (optional for initial local preview):
   ```bash
   cp .env.example .env.local
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```
4. Run unit tests & typechecks:
   ```bash
   npm test
   npm run typecheck
   npm run build
   ```

---

## Production Setup Checklist

### 1. Firebase Project & Blaze Plan
1. Create a Firebase project and upgrade to the **Blaze (pay-as-you-go)** plan if deploying Cloud Functions / App Hosting.
2. Enable **Authentication → Sign-in method → Google** and copy the **Web Client ID** into `NEXT_PUBLIC_GOOGLE_CLIENT_ID` for **Google One Tap**.
3. Enable **Cloud Firestore** and **Firebase Storage**.
4. Deploy rules and indexes:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes,storage
   ```
5. Generate a Firebase Admin Service Account key and populate `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, and `FIREBASE_ADMIN_PRIVATE_KEY` in `.env.local` (or hosting secrets).
6. Seed Firestore:
   ```bash
   npm run seed
   ```

### 2. Razorpay & Webhooks
1. Create a Razorpay account and complete KYC.
2. Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` (server-only env vars — never use `NEXT_PUBLIC_`).
3. In Razorpay Dashboard → **Webhooks**, create a webhook pointing to:
   `https://<your-domain>/api/webhooks/razorpay`
4. Subscribe to events: `payment_link.paid`, `qr_code.credited`, `payment.captured`, `payment.failed`.
5. Set `RAZORPAY_WEBHOOK_SECRET` to match the Razorpay webhook secret.

### 3. Google Drive API v3 (Media Storage) & Welcome Emails
- **Google Drive Media Storage**: Uploaded studio images & videos are stored in Google Drive via `/api/admin/media/upload`, made readable via Drive permissions, and their links are saved in Firestore (`mediaAssets`, `artworks`, `siteSettings/home`).
  - For personal Gmail My Drive, configure `GOOGLE_DRIVE_CLIENT_ID`, `GOOGLE_DRIVE_CLIENT_SECRET`, `GOOGLE_DRIVE_REFRESH_TOKEN`, and `GOOGLE_DRIVE_FOLDER_ID`.
  - For Google Workspace Shared Drives, you may instead configure `GOOGLE_DRIVE_CLIENT_EMAIL`, `GOOGLE_DRIVE_PRIVATE_KEY`, and `GOOGLE_DRIVE_FOLDER_ID`.
- **Welcome Email on First Sign-In**: When a new user signs in with Google or Google One Tap, `/api/auth/sync-user` creates `users/{uid}` in Firestore (`isAdmin: false` unless allowlisted) and sends a welcome email via `RESEND_API_KEY` or `SMTP_USER` / `SMTP_PASS` (e.g., Brevo SMTP via `smtp-relay.brevo.com:587`).
- **Admin Access (`isAdmin`)**: Owners can toggle `isAdmin: true` for any user in `/admin` → **Users & isAdmin** (or set `ADMIN_EMAILS`).

### 4. Custom Domain & Analytics
1. Set `NEXT_PUBLIC_SITE_URL` to your canonical `https://...` domain (used for `sitemap.xml`, `robots.txt`, Open Graph, and Razorpay callbacks).
2. Add your GA4 Measurement ID (`NEXT_PUBLIC_GA_ID`) and verify Google Search Console using the auto-generated `/sitemap.xml`.

---

## Docs
- [Implementation Plan & Data Gaps](docs/PLAN.md)
- [Studio Admin User Guide](docs/ADMIN_GUIDE.md)
- [Studio Handover Checklist](docs/HANDOVER_CHECKLIST.md)
"# RcaOnline" 
