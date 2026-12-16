# Richa Chandrawanshi Arts — Studio Admin User Guide (`/admin`)

## 1. Signing In
- Open `/admin` and click **Google Sign In** (or accept the **Google One Tap** prompt).
- Staff accounts are authorized via Firebase custom claims (`owner` or `editor`) or `ADMIN_EMAILS`.
- **Roles**:
  - `owner`: Full access (Orders, Catalogue, Workshops, Journal, Homepage Settings, Staff Roles).
  - `editor`: Operational access (Enquiries, Orders, Payments, Catalogue, Workshops, Journal).

## 2. Converting an Enquiry to an Official Order
1. Open **Enquiries** in `/admin`.
2. Review customer delivery details, pincode, selected artwork(s), inch size, and customization notes.
3. Click **Confirm & Create Order**.
4. Enter the agreed **Unit Amount (INR)** per item, **Shipping & Crating (INR)**, and any **Discount (INR)**.
5. Click **Create Official Order** — the system generates a unique reference (`RCA-YYYY-####`) and a dedicated payment link at `/pay/RCA-YYYY-####`.

## 3. Generating Payment Links / UPI QR & Verifying Manual Payments
1. Open **Orders & Payments** and locate the order (`RCA-YYYY-####`).
2. Click **Generate Payment Link / QR**:
   - Choose **Razorpay Payment Link** (cards/UPI/netbanking), **Razorpay Dynamic UPI QR**, or **Manual UPI QR Fallback**.
   - Select **Advance**, **Balance**, or **Full Payment** and enter the amount in INR.
3. Share `/pay/RCA-YYYY-####` with the customer on WhatsApp.
4. For Razorpay payments, status automatically updates to `advance_paid` or `paid` once the verified webhook fires.
5. For Manual UPI QR submissions (`manual_review`), verify the UTR in your bank statement and click **Approve Manual Payment** — the system logs your email and marks it **Manually Verified**.

## 4. Completing Seeded Sizes, Prices & Drafts
- **Catalogue & 8 Sizes**: Populate the 8 master inch size slots (e.g., `24 x 36 in`) and toggle `Show Price` / `status` (`draft | coming_soon | live | hidden | archived`).
- **Drafts intentionally hidden from public**:
  - *The Divine Collection* (`Divine Gaze / Devi`, `The Eternal / Shiva`)
  - *Floral Wall* (`Wall Installations`)
- **Launch Manager**: Set an IST `launchAt` date/time on Coming Soon collections (e.g., *Texture Art*) only when ready to display a live countdown.
