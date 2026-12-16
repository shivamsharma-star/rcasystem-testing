import { z } from 'zod';

export const orderRequestItemSchema = z.object({
  artworkId: z.string().min(1, 'Please select an artwork'),
  artworkName: z.string().min(1),
  themeName: z.string().optional().default(''),
  variantId: z.string().min(1, 'Please select a size / variation'),
  sizeInches: z.string().min(1, 'Please select a size in inches'),
  quantity: z.coerce.number().int().min(1).max(25),
});

export const orderRequestSchema = z.object({
  type: z.enum(['order_request', 'consultation', 'workshop', 'contact']).default('order_request'),
  customerName: z.string().trim().min(2, 'Your name is required'),
  instagramId: z.string().trim().min(1, 'Instagram ID is required (or enter N/A)'),
  whatsappNumber: z
    .string()
    .trim()
    .regex(/^[+\d\s-]{8,16}$/, 'Enter a valid WhatsApp number'),
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  deliveryName: z.string().trim().min(2, 'Name on delivery address is required'),
  deliveryAddress: z.string().trim().min(6, 'Full delivery address is required'),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Pincode must be a 6-digit number'),
  city: z.string().trim().min(2, 'City is required'),
  state: z.string().trim().min(2, 'State is required'),
  deliveryPhone: z
    .string()
    .trim()
    .regex(/^[+\d\s-]{8,16}$/, 'Enter a valid delivery contact number'),
  mapCoordinates: z
    .object({ lat: z.number(), lng: z.number() })
    .optional()
    .nullable(),
  items: z.array(orderRequestItemSchema).min(1, 'Select at least one artwork'),
  customizationNotes: z
    .string()
    .trim()
    .min(1, 'Enter customization details & expected delivery date, or "N/A"'),
  expectedDeliveryDate: z
    .string()
    .trim()
    .min(1, 'Enter expected delivery date or "N/A"'),
  customAnswers: z.record(z.string()).optional(),
  referenceImageUrl: z
    .string()
    .trim()
    .refine(
      (v) => !v || v.startsWith('/api/media/') || /^https?:\/\//i.test(v),
      'Provide a valid media URL'
    )
    .optional()
    .nullable()
    .or(z.literal('')),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Please acknowledge the delivery timeline and studio terms' }),
  }),
});

export const subscriberSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address'),
  artworkOrThemeSlug: z.string().trim().optional(),
  consentGiven: z.literal(true, {
    errorMap: () => ({ message: 'Please confirm email notification consent' }),
  }),
});

export const contactSchema = z.object({
  customerName: z.string().trim().min(2, 'Your name is required'),
  email: z.string().trim().email('Valid email is required'),
  whatsappNumber: z.string().trim().min(8, 'WhatsApp number is required'),
  subject: z.string().trim().min(2, 'Subject is required'),
  message: z.string().trim().min(5, 'Please share a brief message'),
  customAnswers: z.record(z.string()).optional(),
  captchaToken: z.string().optional(),
  captchaInput: z.string().optional(),
});

export const manualUpiSubmissionSchema = z.object({
  orderRef: z.string().trim().regex(/^RCA-\d{4}-\d{4}$/, 'Invalid order reference'),
  amountInr: z.coerce.number().positive(),
  purpose: z.enum(['advance', 'balance', 'full']).default('full'),
  utrNumber: z
    .string()
    .trim()
    .min(6, 'Transaction ID / UTR must be at least 6 characters')
    .max(50),
  transactionTime: z
    .string()
    .trim()
    .min(4, 'Please enter the date & time shown on your payment receipt'),
  payerUpiId: z.string().trim().max(80).optional().default(''),
  screenshotUrl: z
    .union([
      z.literal(''),
      z
        .string()
        .trim()
        .refine(
          (v) =>
            !v.startsWith('data:') &&
            (v.startsWith('/api/media/') || /^https?:\/\//i.test(v)),
          'Please upload the payment screenshot to Google Drive or provide a valid image URL'
        ),
    ])
    .optional()
    .default(''),
});

export const createPaymentRequestSchema = z.object({
  orderId: z.string().min(1),
  method: z.enum(['razorpay_link', 'razorpay_qr', 'manual_upi', 'both']),
  purpose: z.enum(['advance', 'balance', 'full']),
  amountInr: z.coerce.number().int().positive('Amount must be at least ₹1'),
  notes: z.string().max(300).optional().default(''),
});

export type OrderRequestInput = z.infer<typeof orderRequestSchema>;
