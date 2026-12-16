import type { CustomFormField, RuntimeFormTarget, SiteSettingsHome } from '@/types/rca';

export const DEFAULT_WORKSHOP_FORM_FIELDS: CustomFormField[] = [
  {
    id: 'ws_core_name',
    key: 'customerName',
    label: 'Full Name',
    type: 'text',
    placeholder: 'Your full name',
    required: true,
    active: true,
    order: 1,
    isCore: true,
  },
  {
    id: 'ws_core_email',
    key: 'email',
    label: 'Email Address',
    type: 'email',
    placeholder: 'you@example.com',
    required: true,
    active: true,
    order: 2,
    isCore: true,
  },
  {
    id: 'ws_core_whatsapp',
    key: 'whatsappNumber',
    label: 'WhatsApp / Phone Number',
    type: 'tel',
    placeholder: '+91 98XXXXXXXX',
    required: true,
    active: true,
    order: 3,
    isCore: true,
  },
  {
    id: 'ws_core_location',
    key: 'location',
    label: 'Preferred City / Location',
    type: 'text',
    placeholder: 'e.g. Bengaluru, Mumbai, or Online',
    required: false,
    active: true,
    order: 4,
    isCore: true,
  },
  {
    id: 'ws_core_date',
    key: 'preferredDate',
    label: 'Preferred Date',
    type: 'date',
    placeholder: '',
    required: false,
    active: true,
    order: 5,
    isCore: true,
  },
  {
    id: 'ws_core_time',
    key: 'preferredTime',
    label: 'Preferred Time Slot',
    type: 'time',
    placeholder: '',
    required: false,
    active: true,
    order: 6,
    isCore: true,
  },
  {
    id: 'ws_core_notes',
    key: 'notes',
    label: 'Group Size / Experience / Notes',
    type: 'textarea',
    placeholder: 'Number of seats, experience level, or special requests...',
    required: false,
    active: true,
    order: 7,
    isCore: true,
  },
];

export const DEFAULT_ENQUIRY_FORM_FIELDS: CustomFormField[] = [
  {
    id: 'enq_core_name',
    key: 'customerName',
    label: 'Your Name',
    type: 'text',
    placeholder: 'Full name',
    required: true,
    active: true,
    order: 1,
    isCore: true,
  },
  {
    id: 'enq_core_instagram',
    key: 'instagramId',
    label: 'Instagram ID',
    type: 'text',
    placeholder: '@username or N/A',
    required: true,
    active: true,
    order: 2,
    isCore: true,
  },
  {
    id: 'enq_core_whatsapp',
    key: 'whatsappNumber',
    label: 'WhatsApp Number',
    type: 'tel',
    placeholder: '+91 98XXXXXXXX',
    required: true,
    active: true,
    order: 3,
    isCore: true,
  },
  {
    id: 'enq_core_email',
    key: 'email',
    label: 'Email Address',
    type: 'email',
    placeholder: 'For official order receipt',
    required: false,
    active: true,
    order: 4,
    isCore: true,
  },
  {
    id: 'enq_core_location',
    key: 'deliveryAddress',
    label: 'Full Delivery Address & Location',
    type: 'textarea',
    placeholder: 'House / Street / Landmark',
    required: true,
    active: true,
    order: 5,
    isCore: true,
  },
  {
    id: 'enq_core_date',
    key: 'expectedDeliveryDate',
    label: 'Expected Delivery Date (or "N/A")',
    type: 'text',
    placeholder: 'e.g. March 2027 or "N/A"',
    required: true,
    active: true,
    order: 6,
    isCore: true,
  },
  {
    id: 'enq_core_notes',
    key: 'customizationNotes',
    label: 'Customization Details',
    type: 'textarea',
    placeholder: 'Color palette notes, framing preference, wall dimensions, or "N/A"',
    required: true,
    active: true,
    order: 7,
    isCore: true,
  },
];

export const DEFAULT_CONTACT_FORM_FIELDS: CustomFormField[] = [
  {
    id: 'con_core_name',
    key: 'customerName',
    label: 'Your Name',
    type: 'text',
    placeholder: 'Full name',
    required: true,
    active: true,
    order: 1,
    isCore: true,
  },
  {
    id: 'con_core_email',
    key: 'email',
    label: 'Email Address',
    type: 'email',
    placeholder: 'you@example.com',
    required: true,
    active: true,
    order: 2,
    isCore: true,
  },
  {
    id: 'con_core_whatsapp',
    key: 'whatsappNumber',
    label: 'WhatsApp Number',
    type: 'tel',
    placeholder: '+91 98XXXXXXXX',
    required: true,
    active: true,
    order: 3,
    isCore: true,
  },
  {
    id: 'con_core_subject',
    key: 'subject',
    label: 'Subject',
    type: 'text',
    placeholder: 'Bespoke wall commission, press, workshop...',
    required: true,
    active: true,
    order: 4,
    isCore: true,
  },
  {
    id: 'con_core_message',
    key: 'message',
    label: 'Message',
    type: 'textarea',
    placeholder: 'Share your space dimensions, timeline, or question...',
    required: true,
    active: true,
    order: 5,
    isCore: true,
  },
];

export function resolveFormFields(
  target: RuntimeFormTarget,
  settings?: Partial<SiteSettingsHome> | null
): CustomFormField[] {
  if (target === 'workshop') {
    const saved = settings?.workshopFormFields;
    return (saved && saved.length > 0 ? saved : DEFAULT_WORKSHOP_FORM_FIELDS)
      .slice()
      .sort((a, b) => a.order - b.order);
  }
  if (target === 'contact') {
    const saved = settings?.contactFormFields;
    return (saved && saved.length > 0 ? saved : DEFAULT_CONTACT_FORM_FIELDS)
      .slice()
      .sort((a, b) => a.order - b.order);
  }
  // Enquiry merges enquiryFormFields + legacy customFormFields if any
  const saved = settings?.enquiryFormFields;
  if (saved && saved.length > 0) {
    return saved.slice().sort((a, b) => a.order - b.order);
  }
  const legacyExtras = (settings?.customFormFields || []).map((f, idx) => ({
    ...f,
    order: f.order || DEFAULT_ENQUIRY_FORM_FIELDS.length + idx + 1,
  }));
  return [...DEFAULT_ENQUIRY_FORM_FIELDS, ...legacyExtras].sort((a, b) => a.order - b.order);
}
