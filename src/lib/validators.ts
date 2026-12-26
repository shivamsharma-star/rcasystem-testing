import { z } from 'zod';
import { getCountryConfig, isValidInternationalPhone, validatePostalCode } from '@/data/countries';

export const orderRequestItemSchema = z.object({
  artworkId: z.string().min(1, 'Please select an artwork'),
  artworkName: z.string().min(1),
  themeName: z.string().optional().default(''),
  variantId: z.string().min(1, 'Please select a size / variation'),
  sizeInches: z.string().min(1, 'Please select a size in inches'),
  quantity: z.coerce.number().int().min(1).max(25),
});

export const orderRequestSchema = z
  .object({
    type: z.enum(['order_request', 'consultation', 'workshop', 'contact']).default('order_request'),
    enquiryMode: z.enum(['quick', 'full']).optional().default('full'),
    customerName: z.string().trim().min(2, 'Your name is required'),
    instagramId: z.string().trim().optional().default(''),
    whatsappNumber: z.string().trim().optional().default(''),
    email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
    country: z.string().trim().optional().default('India'),
    deliveryName: z.string().trim().optional().default(''),
    deliveryAddress: z.string().trim().optional().default(''),
    pincode: z.string().trim().optional().default(''),
    city: z.string().trim().optional().default(''),
    state: z.string().trim().optional().default(''),
    deliveryPhone: z.string().trim().optional().default(''),
    mapCoordinates: z
      .object({ lat: z.number(), lng: z.number() })
      .optional()
      .nullable(),
    items: z.array(orderRequestItemSchema).min(1, 'Select at least one artwork'),
    customizationNotes: z.string().trim().optional().default(''),
    expectedDeliveryDate: z.string().trim().optional().default(''),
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
  })
  .superRefine((data, ctx) => {
    const hasEmail = Boolean(data.email && data.email.trim());
    const hasPhone = Boolean(data.whatsappNumber && data.whatsappNumber.trim());

    if (hasPhone && !isValidInternationalPhone(data.whatsappNumber)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['whatsappNumber'],
        message: 'Enter a valid WhatsApp / phone number with country code',
      });
    }

    if (data.enquiryMode === 'quick') {
      if (!hasEmail && !hasPhone) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['whatsappNumber'],
          message: 'Provide either your email address or WhatsApp number',
        });
      }
      return;
    }

    if (!hasPhone) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['whatsappNumber'],
        message: 'Enter a valid WhatsApp number with country code',
      });
    }
    if (!data.deliveryName || data.deliveryName.trim().length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deliveryName'], message: 'Name on delivery address is required' });
    }
    if (!data.deliveryAddress || data.deliveryAddress.trim().length < 5) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deliveryAddress'], message: 'Full delivery address is required' });
    }
    if (!data.city || data.city.trim().length < 2) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['city'], message: 'City is required' });
    }
    const countryCfg = getCountryConfig(data.country || 'India');
    if (countryCfg.regionRequired && (!data.state || data.state.trim().length < 2)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['state'], message: `${countryCfg.regionLabel} is required` });
    }
    const postalCheck = validatePostalCode(data.country || 'India', data.pincode || '');
    if (!postalCheck.valid) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['pincode'], message: postalCheck.message || 'Enter a valid postal code' });
    }
    if (!data.deliveryPhone || !isValidInternationalPhone(data.deliveryPhone)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['deliveryPhone'], message: 'Enter a valid delivery contact number with country code' });
    }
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
  message: z.string().trim().min(1, 'Please enter a message'),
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

export const workshopEventSchema = z
  .object({
    title: z.string().trim().min(2, 'Workshop title is required'),
    type: z.enum(['private', 'online', 'offline']).default('offline'),
    theme: z.string().trim().optional().default('Resin Art'),
    startDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start Date must be in YYYY-MM-DD format'),
    endDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'End Date must be in YYYY-MM-DD format')
      .optional()
      .nullable()
      .or(z.literal('')),
    startTime: z.string().trim().optional().default('11:00'),
    endTime: z.string().trim().optional().default('15:00'),
    feeInr: z.coerce.number().nonnegative().nullable().optional(),
    city: z.string().trim().optional().default('Bengaluru'),
    venue: z.string().trim().optional().default('To be confirmed upon registration'),
    description: z.string().trim().optional().default(''),
    seatsNote: z.string().trim().optional().default(''),
    coverImage: z.string().trim().optional().nullable(),
    status: z.enum(['draft', 'coming_soon', 'live', 'hidden', 'archived']).default('live'),
  })
  .superRefine((data, ctx) => {
    const end = (data.endDate || '').trim();
    if (end && end < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'End Date cannot be earlier than Start Date',
      });
    }
  });

export type OrderRequestInput = z.infer<typeof orderRequestSchema>;
