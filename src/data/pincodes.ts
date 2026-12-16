/**
 * Indian Pincode prefix -> State / Major City auto-suggest mapping.
 * Covers all 1-9 postal regions of India for instant, offline-capable form assistance.
 */
interface PincodeSuggestion {
  state: string;
  city: string;
}

const EXACT_PINCODES: Record<string, PincodeSuggestion> = {
  '560001': { city: 'Bengaluru', state: 'Karnataka' },
  '560034': { city: 'Bengaluru', state: 'Karnataka' },
  '560038': { city: 'Bengaluru', state: 'Karnataka' },
  '560100': { city: 'Bengaluru', state: 'Karnataka' },
  '400001': { city: 'Mumbai', state: 'Maharashtra' },
  '400050': { city: 'Mumbai', state: 'Maharashtra' },
  '411001': { city: 'Pune', state: 'Maharashtra' },
  '110001': { city: 'New Delhi', state: 'Delhi' },
  '122001': { city: 'Gurugram', state: 'Haryana' },
  '201301': { city: 'Noida', state: 'Uttar Pradesh' },
  '500001': { city: 'Hyderabad', state: 'Telangana' },
  '600001': { city: 'Chennai', state: 'Tamil Nadu' },
  '700001': { city: 'Kolkata', state: 'West Bengal' },
  '380001': { city: 'Ahmedabad', state: 'Gujarat' },
  '302001': { city: 'Jaipur', state: 'Rajasthan' },
  '462001': { city: 'Bhopal', state: 'Madhya Pradesh' },
  '452001': { city: 'Indore', state: 'Madhya Pradesh' },
  '160001': { city: 'Chandigarh', state: 'Chandigarh' },
  '682001': { city: 'Kochi', state: 'Kerala' },
  '403001': { city: 'Panaji', state: 'Goa' },
};

const PREFIX_3_MAP: Record<string, PincodeSuggestion> = {
  '110': { city: 'New Delhi', state: 'Delhi' },
  '122': { city: 'Gurugram', state: 'Haryana' },
  '160': { city: 'Chandigarh', state: 'Chandigarh' },
  '201': { city: 'Noida', state: 'Uttar Pradesh' },
  '226': { city: 'Lucknow', state: 'Uttar Pradesh' },
  '302': { city: 'Jaipur', state: 'Rajasthan' },
  '380': { city: 'Ahmedabad', state: 'Gujarat' },
  '395': { city: 'Surat', state: 'Gujarat' },
  '400': { city: 'Mumbai', state: 'Maharashtra' },
  '403': { city: 'Panaji', state: 'Goa' },
  '411': { city: 'Pune', state: 'Maharashtra' },
  '440': { city: 'Nagpur', state: 'Maharashtra' },
  '452': { city: 'Indore', state: 'Madhya Pradesh' },
  '462': { city: 'Bhopal', state: 'Madhya Pradesh' },
  '500': { city: 'Hyderabad', state: 'Telangana' },
  '530': { city: 'Visakhapatnam', state: 'Andhra Pradesh' },
  '560': { city: 'Bengaluru', state: 'Karnataka' },
  '600': { city: 'Chennai', state: 'Tamil Nadu' },
  '641': { city: 'Coimbatore', state: 'Tamil Nadu' },
  '682': { city: 'Kochi', state: 'Kerala' },
  '700': { city: 'Kolkata', state: 'West Bengal' },
  '751': { city: 'Bhubaneswar', state: 'Odisha' },
  '781': { city: 'Guwahati', state: 'Assam' },
};

const REGION_1_STATE: Record<string, string> = {
  '1': 'Delhi / Haryana / Punjab / Chandigarh',
  '2': 'Uttar Pradesh / Uttarakhand',
  '3': 'Rajasthan / Gujarat',
  '4': 'Maharashtra / Goa / Madhya Pradesh',
  '5': 'Telangana / Andhra Pradesh / Karnataka',
  '6': 'Tamil Nadu / Kerala',
  '7': 'West Bengal / Odisha / Northeast',
  '8': 'Bihar / Jharkhand',
};

export function suggestLocationFromPincode(pincode: string): Partial<PincodeSuggestion> | null {
  const clean = pincode.trim();
  if (!/^\d{6}$/.test(clean)) return null;

  if (EXACT_PINCODES[clean]) return EXACT_PINCODES[clean];
  const prefix3 = clean.slice(0, 3);
  if (PREFIX_3_MAP[prefix3]) return PREFIX_3_MAP[prefix3];
  const firstDigit = clean[0];
  if (REGION_1_STATE[firstDigit]) {
    return { state: REGION_1_STATE[firstDigit] };
  }
  return null;
}
