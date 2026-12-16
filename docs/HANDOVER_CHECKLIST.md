# RCA Studio Handover Checklist

## Account & Infrastructure Ownership
- [ ] **Google / Firebase Project**: Studio owner (`richa.chandrawanshi.arts@gmail.com`) holds Owner IAM role.
- [ ] **Google OAuth Client ID**: Authorized JavaScript origins & redirect URIs updated for production domain (required for Google One Tap).
- [ ] **Razorpay Account**: KYC verified; live `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` stored exclusively in server environment secrets.
- [ ] **UPI VPA**: `NEXT_PUBLIC_RCA_UPI_VPA` verified for manual QR fallback.
- [ ] **Domain & SSL**: Custom domain connected with HTTPS enforced; `NEXT_PUBLIC_SITE_URL` updated.
- [ ] **Analytics & Search Console**: `NEXT_PUBLIC_GA_ID` configured; `/sitemap.xml` submitted to Google Search Console.

## Content & Catalogue Completion
- [ ] Populate the 8 master inch sizes in `/admin` → **Catalogue & 8 Sizes**.
- [ ] Confirm dimensions/variants for Lotus Pond (*Signature* 7, *Intricate* 7, *Padma Vana* 4).
- [ ] Upload high-resolution studio photos, close-ups, and room mockups to Firebase Storage.
- [ ] Confirm titles/visibility for *The Divine Collection* and *Floral Wall* when ready to move from `draft` to `live`.
- [ ] Set private workshop minimum billing and upcoming city workshop fees/venues in `/admin` → **Workshops**.
- [ ] Replace `[Studio Legal Text Pending]` blocks in Privacy, Terms, Shipping, and Refund policies.

## Backups & Exports
- [ ] Weekly CSV export from `/admin` → **Orders & Payments** for bookkeeping.
- [ ] Monthly CSV export from `/admin` → **Subscribers**.
- [ ] Firestore automated scheduled backups enabled in Google Cloud Console.
