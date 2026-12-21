export type SupportedLanguage = 'en' | 'hi' | 'kn' | 'te' | 'ta' | 'ml';

export interface LanguageOption {
  code: SupportedLanguage;
  nativeLabel: string;
  englishLabel: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', nativeLabel: 'English', englishLabel: 'English', shortLabel: 'EN' },
  { code: 'hi', nativeLabel: 'हिन्दी', englishLabel: 'Hindi', shortLabel: 'हिं' },
  { code: 'kn', nativeLabel: 'ಕನ್ನಡ', englishLabel: 'Kannada', shortLabel: 'ಕನ್ನ' },
  { code: 'te', nativeLabel: 'తెలుగు', englishLabel: 'Telugu', shortLabel: 'తె' },
  { code: 'ta', nativeLabel: 'தமிழ்', englishLabel: 'Tamil', shortLabel: 'த' },
  { code: 'ml', nativeLabel: 'മലയാളം', englishLabel: 'Malayalam', shortLabel: 'മ' },
];

export interface TranslationDict {
  nav_artworks: string;
  nav_custom_art: string;
  nav_workshops: string;
  nav_collaborations: string;
  nav_journal: string;
  nav_about: string;
  nav_contact: string;
  nav_enquire: string;
  nav_home: string;
  nav_account: string;
  nav_pay_order: string;
  nav_language: string;
  nav_upcoming_workshop: string;
  nav_view_dates: string;
  art_price: string;
  art_price_on_request: string;
  art_handcrafted_for_you: string;
  art_request_purchase: string;
  art_enquire_now: string;
  art_whatsapp_cta: string;
  footer_explore: string;
  footer_studio: string;
  footer_information: string;
  footer_worldwide_shipping: string;
  footer_terms: string;
  footer_shipping: string;
  footer_refund: string;
  footer_privacy: string;
}

const EN: TranslationDict = {
  nav_artworks: 'Artworks',
  nav_custom_art: 'Custom Art',
  nav_workshops: 'Workshops',
  nav_collaborations: 'Collaborations',
  nav_journal: 'Journal',
  nav_about: 'About',
  nav_contact: 'Contact',
  nav_enquire: 'Enquire',
  nav_home: 'Home',
  nav_account: 'My Dashboard',
  nav_pay_order: 'Pay Order',
  nav_language: 'Language',
  nav_upcoming_workshop: 'Upcoming workshop',
  nav_view_dates: 'View dates',
  art_price: 'Price',
  art_price_on_request: 'Price on request',
  art_handcrafted_for_you: 'Handcrafted for you',
  art_request_purchase: 'Request to purchase',
  art_enquire_now: 'Enquire now',
  art_whatsapp_cta: 'Enquire on WhatsApp',
  footer_explore: 'Explore',
  footer_studio: 'The Studio',
  footer_information: 'Information',
  footer_worldwide_shipping: 'Worldwide shipping available',
  footer_terms: 'Terms',
  footer_shipping: 'Shipping & Delivery',
  footer_refund: 'Refund Policy',
  footer_privacy: 'Privacy Policy',
};

const DICTS: Record<SupportedLanguage, Partial<TranslationDict>> = {
  en: EN,
  hi: {
    nav_artworks: 'कलाकृतियाँ',
    nav_custom_art: 'कस्टम आर्ट',
    nav_workshops: 'कार्यशालाएँ',
    nav_collaborations: 'सहयोग',
    nav_journal: 'जर्नल',
    nav_about: 'परिचय',
    nav_contact: 'संपर्क',
    nav_enquire: 'पूछताछ',
    nav_home: 'होम',
    nav_account: 'मेरा डैशबोर्ड',
    nav_pay_order: 'भुगतान',
    nav_language: 'भाषा',
    nav_upcoming_workshop: 'आगामी कार्यशाला',
    nav_view_dates: 'तिथियाँ देखें',
    art_price: 'मूल्य',
    art_price_on_request: 'अनुरोध पर मूल्य',
    art_handcrafted_for_you: 'आपके लिए हस्तनिर्मित',
    art_request_purchase: 'खरीदने का अनुरोध करें',
    art_enquire_now: 'अभी पूछताछ करें',
    art_whatsapp_cta: 'WhatsApp पर पूछें',
    footer_explore: 'खोजें',
    footer_studio: 'स्टूडियो',
    footer_information: 'जानकारी',
    footer_worldwide_shipping: 'विश्वभर में शिपिंग उपलब्ध',
    footer_terms: 'नियम व शर्तें',
    footer_shipping: 'शिपिंग और डिलीवरी',
    footer_refund: 'रिफंड नीति',
    footer_privacy: 'गोपनीयता नीति',
  },
  kn: {
    nav_artworks: 'ಕಲಾಕೃತಿಗಳು',
    nav_custom_art: 'ಕಸ್ಟಮ್ ಕಲೆ',
    nav_workshops: 'ಕಾರ್ಯಾಗಾರಗಳು',
    nav_collaborations: 'ಸಹಯೋಗಗಳು',
    nav_journal: 'ಜರ್ನಲ್',
    nav_about: 'ನಮ್ಮ ಬಗ್ಗೆ',
    nav_contact: 'ಸಂಪರ್ಕಿಸಿ',
    nav_enquire: 'ವಿಚಾರಿಸಿ',
    nav_home: 'ಮುಖಪುಟ',
    nav_account: 'ನನ್ನ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    nav_pay_order: 'ಪಾವತಿ',
    nav_language: 'ಭಾಷೆ',
    nav_upcoming_workshop: 'ಮುಂಬರುವ ಕಾರ್ಯಾಗಾರ',
    nav_view_dates: 'ದಿನಾಂಕ ನೋಡಿ',
    art_price: 'ಬೆಲೆ',
    art_price_on_request: 'ಕೋರಿಕೆಯ ಮೇರೆಗೆ ಬೆಲೆ',
    art_handcrafted_for_you: 'ನಿಮಗಾಗಿ ಹಸ್ತನಿರ್ಮಿತ',
    art_request_purchase: 'ಖರೀದಿಗೆ ವಿನಂತಿಸಿ',
    art_enquire_now: 'ಈಗ ವಿಚಾರಿಸಿ',
    art_whatsapp_cta: 'WhatsApp ನಲ್ಲಿ ವಿಚಾರಿಸಿ',
    footer_explore: 'ಅನ್ವೇಷಿಸಿ',
    footer_studio: 'ಸ್ಟುಡಿಯೋ',
    footer_information: 'ಮಾಹಿತಿ',
    footer_worldwide_shipping: 'ವಿಶ್ವಾದ್ಯಂತ ಶಿಪ್ಪಿಂಗ್ ಲಭ್ಯವಿದೆ',
    footer_terms: 'ನಿಯಮಗಳು',
    footer_shipping: 'ಶಿಪ್ಪಿಂಗ್ ಮತ್ತು ವಿತರಣೆ',
    footer_refund: 'ಮರುಪಾವತಿ ನೀತಿ',
    footer_privacy: 'ಗೌಪ್ಯತಾ ನೀತಿ',
  },
  te: {
    nav_artworks: 'కళాఖండాలు',
    nav_custom_art: 'కస్టమ్ ఆర్ట్',
    nav_workshops: 'వర్క్‌షాప్‌లు',
    nav_collaborations: 'సహకారాలు',
    nav_journal: 'జర్నల్',
    nav_about: 'మా గురించి',
    nav_contact: 'సంప్రదించండి',
    nav_enquire: 'విచారించండి',
    nav_home: 'హోమ్',
    nav_account: 'నా డాష్‌బోర్డ్',
    nav_pay_order: 'చెల్లింపు',
    nav_language: 'భాష',
    nav_upcoming_workshop: 'రాబోయే వర్క్‌షాప్',
    nav_view_dates: 'తేదీలు చూడండి',
    art_price: 'ధర',
    art_price_on_request: 'అభ్యర్థనపై ధర',
    art_handcrafted_for_you: 'మీ కోసం చేతితో రూపొందించబడింది',
    art_request_purchase: 'కొనుగోలు అభ్యర్థన',
    art_enquire_now: 'ఇప్పుడు విచారించండి',
    art_whatsapp_cta: 'WhatsApp లో అడగండి',
    footer_explore: 'అన్వేషించండి',
    footer_studio: 'స్టూడియో',
    footer_information: 'సమాచారం',
    footer_worldwide_shipping: 'ప్రపంచవ్యాప్త షిప్పింగ్ అందుబాటులో ఉంది',
    footer_terms: 'నిబంధనలు',
    footer_shipping: 'షిప్పింగ్ & డెలివరీ',
    footer_refund: 'రిఫండ్ విధానం',
    footer_privacy: 'గోప్యతా విధానం',
  },
  ta: {
    nav_artworks: 'கலைப்படைப்புகள்',
    nav_custom_art: 'தனிப்பயன் கலை',
    nav_workshops: 'பட்டறைகள்',
    nav_collaborations: 'கூட்டாண்மை',
    nav_journal: 'இதழ்',
    nav_about: 'எங்களை பற்றி',
    nav_contact: 'தொடர்புக்கு',
    nav_enquire: 'விசாரிக்க',
    nav_home: 'முகப்பு',
    nav_account: 'என் கணக்கு',
    nav_pay_order: 'கட்டணம்',
    nav_language: 'மொழி',
    nav_upcoming_workshop: 'வரவிருக்கும் பட்டறை',
    nav_view_dates: 'தேதிகள்',
    art_price: 'விலை',
    art_price_on_request: 'கோரிக்கையின் பேரில் விலை',
    art_handcrafted_for_you: 'உங்களுக்காகக் கைவினையால் செய்யப்பட்டது',
    art_request_purchase: 'வாங்கக் கோரிக்கை',
    art_enquire_now: 'இப்போது விசாரிக்க',
    art_whatsapp_cta: 'WhatsApp-இல் கேளுங்கள்',
    footer_explore: 'ஆராய்க',
    footer_studio: 'ஸ்டூடியோ',
    footer_information: 'தகவல்',
    footer_worldwide_shipping: 'உலகளாவிய ஷிப்பிங் வசதி உள்ளது',
    footer_terms: 'விதிமுறைகள்',
    footer_shipping: 'ஷிப்பிங் & டெலிவரி',
    footer_refund: 'திரும்பப் பெறுதல் கொள்கை',
    footer_privacy: 'தனியுரிமைக் கொள்கை',
  },
  ml: {
    nav_artworks: 'കലാസൃഷ്ടികൾ',
    nav_custom_art: 'കസ്റ്റം ആർട്ട്',
    nav_workshops: 'വർക്ക്‌ഷോപ്പുകൾ',
    nav_collaborations: 'സഹകരണങ്ങൾ',
    nav_journal: 'ജേണൽ',
    nav_about: 'ഞങ്ങളെക്കുറിച്ച്',
    nav_contact: 'ബന്ധപ്പെടുക',
    nav_enquire: 'അന്വേഷിക്കുക',
    nav_home: 'ഹോം',
    nav_account: 'എന്റെ ഡാഷ്‌ബോർഡ്',
    nav_pay_order: 'പേയ്‌മെന്റ്',
    nav_language: 'ഭാഷ',
    nav_upcoming_workshop: 'വരാനിരിക്കുന്ന വർക്ക്‌ഷോപ്പ്',
    nav_view_dates: 'തീയതികൾ',
    art_price: 'വില',
    art_price_on_request: 'അഭ്യർത്ഥനപ്രകാരം വില',
    art_handcrafted_for_you: 'നിങ്ങൾക്കായി കൈകൊണ്ട് നിർമ്മിച്ചത്',
    art_request_purchase: 'വാങ്ങാൻ അഭ്യർത്ഥിക്കുക',
    art_enquire_now: 'ഇപ്പോൾ അന്വേഷിക്കുക',
    art_whatsapp_cta: 'WhatsApp-ൽ ചോദിക്കുക',
    footer_explore: 'കണ്ടെത്തുക',
    footer_studio: 'സ്റ്റുഡിയോ',
    footer_information: 'വിവരങ്ങൾ',
    footer_worldwide_shipping: 'ലോകമെമ്പാടും ഷിപ്പിംഗ് ലഭ്യമാണ്',
    footer_terms: 'നിബന്ധനകൾ',
    footer_shipping: 'ഷിപ്പിംഗും ഡെലിവറിയും',
    footer_refund: 'റീഫണ്ട് നയം',
    footer_privacy: 'സ്വകാര്യതാ നയം',
  },
};

export function translate(lang: SupportedLanguage, key: keyof TranslationDict): string {
  return DICTS[lang]?.[key] || EN[key];
}

export function isSupportedLanguage(v: string | null | undefined): v is SupportedLanguage {
  return v === 'en' || v === 'hi' || v === 'kn' || v === 'te' || v === 'ta' || v === 'ml';
}
