export type PostalRuleType = 'in_pin' | 'us_zip' | 'uk_postcode' | 'none' | 'generic';

export interface CountryConfig {
  code: string;
  name: string;
  dialCode: string;
  regionLabel: string;
  regionRequired: boolean;
  postalLabel: string;
  postalPlaceholder: string;
  postalRequired: boolean;
  postalRule: PostalRuleType;
}

export const COUNTRIES: CountryConfig[] = [
  { code: 'IN', name: 'India', dialCode: '+91', regionLabel: 'State', regionRequired: true, postalLabel: 'PIN Code (6 digits)', postalPlaceholder: 'e.g. 560001', postalRequired: true, postalRule: 'in_pin' },
  { code: 'US', name: 'United States', dialCode: '+1', regionLabel: 'State', regionRequired: true, postalLabel: 'ZIP Code', postalPlaceholder: 'e.g. 10001 or 94105-1234', postalRequired: true, postalRule: 'us_zip' },
  { code: 'GB', name: 'United Kingdom', dialCode: '+44', regionLabel: 'County / Region', regionRequired: false, postalLabel: 'Postcode', postalPlaceholder: 'e.g. SW1A 1AA', postalRequired: true, postalRule: 'uk_postcode' },
  { code: 'AE', name: 'United Arab Emirates', dialCode: '+971', regionLabel: 'Emirate', regionRequired: true, postalLabel: 'Postal Code (Optional)', postalPlaceholder: 'Not required in UAE', postalRequired: false, postalRule: 'none' },
  { code: 'SG', name: 'Singapore', dialCode: '+65', regionLabel: 'Region (Optional)', regionRequired: false, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 048619', postalRequired: true, postalRule: 'generic' },
  { code: 'AU', name: 'Australia', dialCode: '+61', regionLabel: 'State / Territory', regionRequired: true, postalLabel: 'Postcode', postalPlaceholder: 'e.g. 2000', postalRequired: true, postalRule: 'generic' },
  { code: 'CA', name: 'Canada', dialCode: '+1', regionLabel: 'Province / Territory', regionRequired: true, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. M5V 2T6', postalRequired: true, postalRule: 'generic' },
  { code: 'DE', name: 'Germany', dialCode: '+49', regionLabel: 'State / Region', regionRequired: false, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 10115', postalRequired: true, postalRule: 'generic' },
  { code: 'FR', name: 'France', dialCode: '+33', regionLabel: 'Region', regionRequired: false, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 75001', postalRequired: true, postalRule: 'generic' },
  { code: 'NL', name: 'Netherlands', dialCode: '+31', regionLabel: 'Province', regionRequired: false, postalLabel: 'Postcode', postalPlaceholder: 'e.g. 1012 JS', postalRequired: true, postalRule: 'generic' },
  { code: 'NZ', name: 'New Zealand', dialCode: '+64', regionLabel: 'Region', regionRequired: false, postalLabel: 'Postcode', postalPlaceholder: 'e.g. 1010', postalRequired: true, postalRule: 'generic' },
  { code: 'HK', name: 'Hong Kong', dialCode: '+852', regionLabel: 'District / Area', regionRequired: false, postalLabel: 'Postal Code (Optional)', postalPlaceholder: 'Not required in Hong Kong', postalRequired: false, postalRule: 'none' },
  { code: 'QA', name: 'Qatar', dialCode: '+974', regionLabel: 'Municipality', regionRequired: false, postalLabel: 'Postal Code (Optional)', postalPlaceholder: 'Not required in Qatar', postalRequired: false, postalRule: 'none' },
  { code: 'SA', name: 'Saudi Arabia', dialCode: '+966', regionLabel: 'Province / Region', regionRequired: false, postalLabel: 'Postal Code (Optional)', postalPlaceholder: 'e.g. 11564', postalRequired: false, postalRule: 'generic' },
  { code: 'MY', name: 'Malaysia', dialCode: '+60', regionLabel: 'State', regionRequired: true, postalLabel: 'Postcode', postalPlaceholder: 'e.g. 50450', postalRequired: true, postalRule: 'generic' },
  { code: 'JP', name: 'Japan', dialCode: '+81', regionLabel: 'Prefecture', regionRequired: true, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 100-0001', postalRequired: true, postalRule: 'generic' },
  { code: 'ZA', name: 'South Africa', dialCode: '+27', regionLabel: 'Province', regionRequired: true, postalLabel: 'Postal Code', postalPlaceholder: 'e.g. 2001', postalRequired: true, postalRule: 'generic' },
  { code: 'OTHER', name: 'Other country', dialCode: '+', regionLabel: 'State / Province / Region', regionRequired: false, postalLabel: 'Postal / ZIP Code (Optional)', postalPlaceholder: 'If applicable', postalRequired: false, postalRule: 'generic' },
];

export function getCountryConfig(countryNameOrCode?: string | null): CountryConfig {
  if (!countryNameOrCode) return COUNTRIES[0];
  const target = countryNameOrCode.trim().toLowerCase();
  return COUNTRIES.find((c) => c.name.toLowerCase() === target || c.code.toLowerCase() === target) || COUNTRIES[COUNTRIES.length - 1];
}

export function validatePostalCode(countryName: string | undefined, value: string): { valid: boolean; message?: string } {
  const cfg = getCountryConfig(countryName);
  const trimmed = value.trim();
  if (!trimmed) {
    return cfg.postalRequired
      ? { valid: false, message: `${cfg.postalLabel} is required for ${cfg.name}.` }
      : { valid: true };
  }
  switch (cfg.postalRule) {
    case 'in_pin':
      return /^\d{6}$/.test(trimmed) ? { valid: true } : { valid: false, message: 'Indian PIN code must be 6 digits.' };
    case 'us_zip':
      return /^\d{5}(-\d{4})?$/.test(trimmed) ? { valid: true } : { valid: false, message: 'Enter a valid US ZIP code (e.g. 10001).' };
    case 'uk_postcode':
      return /^[A-Za-z]{1,2}\d[A-Za-z\d]?\s?\d[A-Za-z]{2}$/.test(trimmed) ? { valid: true } : { valid: false, message: 'Enter a valid UK postcode (e.g. SW1A 1AA).' };
    case 'none':
      return /^[A-Za-z0-9\s\-]{0,16}$/.test(trimmed) ? { valid: true } : { valid: false, message: 'Enter a valid postal code or leave blank.' };
    default:
      return /^[A-Za-z0-9\s\-]{2,14}$/.test(trimmed) ? { valid: true } : { valid: false, message: 'Enter a valid postal / ZIP code.' };
  }
}

export function isValidInternationalPhone(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  const digits = trimmed.replace(/\D/g, '');
  return /^\+?[0-9\s\-()]+$/.test(trimmed) && digits.length >= 7 && digits.length <= 15;
}
