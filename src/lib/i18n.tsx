import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type AppLanguage = 'en' | 'hi' | 'pa';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', shortLabel: 'EN' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी', shortLabel: 'हिन्दी' },
  { code: 'pa', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', shortLabel: 'ਪੰਜਾਬੀ' },
];

const STORAGE_KEY = 'nhfr_language';

const TRANSLATIONS: Record<AppLanguage, Record<string, string>> = {
  en: {
    'nav.overview': 'Overview',
    'nav.directory': 'Directory',
    'nav.info': 'Info',
    'nav.aboutUs': 'About Us',
    'nav.workflow': 'Workflow',
    'nav.whyUs': 'Why Us',
    'nav.signIn': 'Try demo',
    'nav.chooseRole': 'Choose your role to continue',
    'nav.rolePatient': 'Demo as Patient',
    'nav.rolePatientDesc': 'Track referrals',
    'nav.roleDoctor': 'Demo as Doctor',
    'nav.roleDoctorDesc': 'Refer patients or manage broadcasts',
    'nav.roleAdmin': 'Demo as Administrator',
    'nav.roleAdminDesc': 'Verification, rules & network audit',
    'nav.allRoles': 'All demo roles',
    'hero.eyebrow': 'NHRF – National Health Referral System',
    'hero.quote': '“For the doctors, by the doctors, and with the doctors.”',
    'hero.powered': 'Powered by PixiClinic · Care with a Gentle Touch',
    'hero.title': 'Closed-loop referrals across India, matched in one broadcast.',
    'hero.subtitle':
      'Send an anonymized triage summary to verified specialists. The first to accept unlocks the prescription under explicit patient consent.',
    'hero.ctaPrimary': 'Open patient demo',
    'hero.ctaSecondary': 'Browse directory',
    'hero.caption': 'Referring clinic to confirmed specialist, tracked end to end.',
    'stats.specialists': 'Verified specialists',
    'stats.facilities': 'Accredited facilities',
    'stats.referrals': 'Referrals coordinated',
    'stats.broadcasts': 'Active live broadcasts',
    'workflow.teaserTitle': 'Every referral follows one visible route.',
    'workflow.teaserFlow': 'Created → Wave broadcast → Atomic claim → Visit attended → Closed.',
    'workflow.teaserCta': 'Explore full workflow',
    'fallback.title': 'If no doctor confirms in time, the patient chooses directly.',
    'fallback.body':
      'When a broadcast window expires with zero acceptances, the referral automatically opens patient-choice fallback so families can pick any verified specialist with transparent fees.',
    'fallback.cta': 'Inspect patient portal',
    'emergency.title': 'Medical emergencies bypass the broadcast queue.',
    'emergency.body':
      'Emergency referrals skip wave timers and log a direct hospital handover immediately. Never wait for platform registration in a life-threatening situation.',
    'continue.title': 'Walk through a live referral right now.',
    'continue.body': 'Every role runs against the live referral engine.',
    'footer.directory': 'Verified directory',
    'footer.audit': 'Governance audit',
    'common.backOverview': '← Back to overview',
    'info.title': 'Platform Info',
    'info.subtitle':
      'NHRF – National Health Referral System, powered by PixiClinic & Hospital. Providing nurturing, family-oriented medical care with compassion, elegance, and warmth—where every patient feels safe, seen, and supported.',
    'info.aboutTitle': 'About NHRF & PixiClinic',
    'info.openWorkflow': 'Open detailed Workflow',
    'info.patientSignIn': 'Patient demo',
    'workflow.pageTitle': 'NHRF Workflow',
    'workflow.pageSubtitle':
      'A complete guide to how closed-loop referrals move from referring clinic to confirmed specialist, how all four workspaces stay synchronized on one live ledger, and how patient data remains protected until acceptance.',
    'workflow.workspacesTitle': 'Four workspaces sharing one live ledger.',
    'workflow.privacyTitle': 'Anonymized until accepted.',
    'shell.exitWorkspace': 'Exit workspace',
    'shell.demoRole': 'Demo role',
    'shell.language': 'Language',
  },
  hi: {
    'nav.overview': 'मुख्य पृष्ठ',
    'nav.directory': 'डायरेक्टरी',
    'nav.info': 'जानकारी',
    'nav.aboutUs': 'हमारे बारे में',
    'nav.workflow': 'कार्यप्रणाली',
    'nav.whyUs': 'हमें क्यों चुनें',
    'nav.signIn': 'डेमो',
    'nav.chooseRole': 'आगे बढ़ने के लिए अपनी भूमिका चुनें',
    'nav.rolePatient': 'मरीज़ के रूप में डेमो',
    'nav.rolePatientDesc': 'रेफरल ट्रैक करें',
    'nav.roleDoctor': 'डॉक्टर के रूप में डेमो',
    'nav.roleDoctorDesc': 'मरीज़ रेफर करें या ब्रॉडकास्ट प्रबंधित करें',
    'nav.roleAdmin': 'प्रशासक के रूप में डेमो',
    'nav.roleAdminDesc': 'सत्यापन, नियम और नेटवर्क ऑडिट',
    'nav.allRoles': 'सभी डेमो भूमिकाएँ',
    'hero.eyebrow': 'NHRF – राष्ट्रीय स्वास्थ्य रेफरल प्रणाली',
    'hero.quote': '“डॉक्टरों के लिए, डॉक्टरों द्वारा, और डॉक्टरों के साथ।”',
    'hero.powered': 'PixiClinic द्वारा संचालित · स्नेहपूर्ण देखभाल',
    'hero.title': 'भारत भर में क्लोज़्ड-लूप रेफरल, एक ही ब्रॉडकास्ट में मिलान।',
    'hero.subtitle':
      'सत्यापित विशेषज्ञों को गुमनाम ट्राइएज सारांश भेजें। स्वीकार करने वाला पहला डॉक्टर मरीज़ की स्पष्ट सहमति से प्रिस्क्रिप्शन देखता है।',
    'hero.ctaPrimary': 'मरीज़ डेमो',
    'hero.ctaSecondary': 'डायरेक्टरी देखें',
    'hero.caption': 'रेफरिंग क्लिनिक से पुष्ट विशेषज्ञ तक, पूरी तरह ट्रैक किया गया।',
    'stats.specialists': 'सत्यापित विशेषज्ञ',
    'stats.facilities': 'मान्यता प्राप्त अस्पताल',
    'stats.referrals': 'समन्वित रेफरल',
    'stats.broadcasts': 'सक्रिय लाइव ब्रॉडकास्ट',
    'workflow.teaserTitle': 'हर रेफरल एक स्पष्ट मार्ग का पालन करता है।',
    'workflow.teaserFlow': 'बनाया गया → वेव ब्रॉडकास्ट → एटॉमिक क्लेम → विज़िट संपन्न → बंद।',
    'workflow.teaserCta': 'पूरी कार्यप्रणाली देखें',
    'fallback.title': 'यदि कोई डॉक्टर समय पर पुष्टि नहीं करता, तो मरीज़ स्वयं चुनता है।',
    'fallback.body':
      'जब ब्रॉडकास्ट समय बिना किसी स्वीकृति के समाप्त हो जाता है, तो रेफरल स्वचालित रूप से मरीज़-चयन विकल्प खोल देता है ताकि परिवार पारदर्शी शुल्क के साथ किसी भी सत्यापित विशेषज्ञ को चुन सकें।',
    'fallback.cta': 'मरीज़ पोर्टल देखें',
    'emergency.title': 'आपातकालीन स्थितियाँ ब्रॉडकास्ट कतार को बायपास करती हैं।',
    'emergency.body':
      'आपातकालीन रेफरल वेव टाइमर को छोड़कर तुरंत सीधे अस्पताल हैंडओवर लॉग करते हैं। जीवन-घातक स्थिति में कभी भी प्रतीक्षा न करें।',
    'continue.title': 'अभी एक लाइव रेफरल का अनुभव करें।',
    'continue.body': 'हर भूमिका लाइव रेफरल इंजन पर कार्य करती है।',
    'footer.directory': 'सत्यापित डायरेक्टरी',
    'footer.audit': 'गवर्नेंस ऑडिट',
    'common.backOverview': '← मुख्य पृष्ठ पर वापस जाएं',
    'info.title': 'प्लेटफ़ॉर्म जानकारी',
    'info.subtitle':
      'NHRF – राष्ट्रीय स्वास्थ्य रेफरल प्रणाली, PixiClinic & Hospital द्वारा संचालित। करुणा, गरिमा और अपनापन के साथ सुरक्षित एवं परिवार-केंद्रित चिकित्सा देखभाल।',
    'info.aboutTitle': 'NHRF और PixiClinic के बारे में',
    'info.openWorkflow': 'विस्तृत कार्यप्रणाली खोलें',
    'info.patientSignIn': 'मरीज़ डेमो',
    'workflow.pageTitle': 'NHRF कार्यप्रणाली',
    'workflow.pageSubtitle':
      'रेफरिंग क्लिनिक से पुष्ट विशेषज्ञ तक क्लोज़्ड-लूप रेफरल कैसे आगे बढ़ते हैं, चारों कार्यस्थल एक लाइव लेजर पर कैसे जुड़े रहते हैं, और स्वीकृति तक मरीज़ का डेटा कैसे सुरक्षित रहता है।',
    'workflow.workspacesTitle': 'एक ही लाइव लेजर साझा करने वाले चार कार्यस्थल।',
    'workflow.privacyTitle': 'स्वीकृति मिलने तक गुमनाम।',
    'shell.exitWorkspace': 'कार्यस्थल से बाहर निकलें',
    'shell.demoRole': 'डेमो भूमिका',
    'shell.language': 'भाषा',
  },
  pa: {
    'nav.overview': 'ਮੁੱਖ ਪੰਨਾ',
    'nav.directory': 'ਡਾਇਰੈਕਟਰੀ',
    'nav.info': 'ਜਾਣਕਾਰੀ',
    'nav.aboutUs': 'ਸਾਡੇ ਬਾਰੇ',
    'nav.workflow': 'ਕਾਰਜ ਪ੍ਰਣਾਲੀ',
    'nav.whyUs': 'ਸਾਨੂੰ ਕਿਉਂ ਚੁਣੋ',
    'nav.signIn': 'ਡੈਮੋ',
    'nav.chooseRole': 'ਅੱਗੇ ਵਧਣ ਲਈ ਆਪਣੀ ਭੂਮਿਕਾ ਚੁਣੋ',
    'nav.rolePatient': 'ਮਰੀਜ਼ ਵਜੋਂ ਡੈਮੋ',
    'nav.rolePatientDesc': 'ਰੈਫਰਲ ਟਰੈਕ ਕਰੋ',
    'nav.roleDoctor': 'ਡਾਕਟਰ ਵਜੋਂ ਡੈਮੋ',
    'nav.roleDoctorDesc': 'ਮਰੀਜ਼ ਰੈਫਰ ਕਰੋ ਜਾਂ ਬ੍ਰਾਡਕਾਸਟ ਪ੍ਰਬੰਧਿਤ ਕਰੋ',
    'nav.roleAdmin': 'ਪ੍ਰਸ਼ਾਸਕ ਵਜੋਂ ਡੈਮੋ',
    'nav.roleAdminDesc': 'ਤਸਦੀਕ, ਨਿਯਮ ਅਤੇ ਨੈੱਟਵਰਕ ਆਡਿਟ',
    'nav.allRoles': 'ਸਾਰੀਆਂ ਡੈਮੋ ਭੂਮਿਕਾਵਾਂ',
    'hero.eyebrow': 'NHRF – ਰਾਸ਼ਟਰੀ ਸਿਹਤ ਰੈਫਰਲ ਪ੍ਰਣਾਲੀ',
    'hero.quote': '“ਡਾਕਟਰਾਂ ਲਈ, ਡਾਕਟਰਾਂ ਵੱਲੋਂ, ਅਤੇ ਡਾਕਟਰਾਂ ਦੇ ਨਾਲ।”',
    'hero.powered': 'PixiClinic ਵੱਲੋਂ ਸੰਚਾਲਿਤ · ਨਰਮ ਛੋਹ ਨਾਲ ਦੇਖਭਾਲ',
    'hero.title': 'ਭਾਰਤ ਭਰ ਵਿੱਚ ਕਲੋਜ਼ਡ-ਲੂਪ ਰੈਫਰਲ, ਇੱਕ ਹੀ ਬ੍ਰਾਡਕਾਸਟ ਵਿੱਚ ਮਿਲਾਨ।',
    'hero.subtitle':
      'ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰਾਂ ਨੂੰ ਗੁਮਨਾਮ ਟ੍ਰਾਈਏਜ ਸਾਰ ਭੇਜੋ। ਸਵੀਕਾਰ ਕਰਨ ਵਾਲਾ ਪਹਿਲਾ ਡਾਕਟਰ ਮਰੀਜ਼ ਦੀ ਸਪੱਸ਼ਟ ਸਹਿਮਤੀ ਨਾਲ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਖੋਲ੍ਹਦਾ ਹੈ।',
    'hero.ctaPrimary': 'ਮਰੀਜ਼ ਡੈਮੋ',
    'hero.ctaSecondary': 'ਡਾਇਰੈਕਟਰੀ ਵੇਖੋ',
    'hero.caption': 'ਰੈਫਰਿੰਗ ਕਲੀਨਿਕ ਤੋਂ ਪੱਕੇ ਮਾਹਿਰ ਤੱਕ, ਪੂਰੀ ਤਰ੍ਹਾਂ ਟਰੈਕ ਕੀਤਾ ਗਿਆ।',
    'stats.specialists': 'ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰ',
    'stats.facilities': 'ਮਾਨਤਾ ਪ੍ਰਾਪਤ ਹਸਪਤਾਲ',
    'stats.referrals': 'ਸਮਨਵਿਤ ਰੈਫਰਲ',
    'stats.broadcasts': 'ਸਰਗਰਮ ਲਾਈਵ ਬ੍ਰਾਡਕਾਸਟ',
    'workflow.teaserTitle': 'ਹਰ ਰੈਫਰਲ ਇੱਕ ਸਪੱਸ਼ਟ ਰਸਤੇ ਦੀ ਪਾਲਣਾ ਕਰਦਾ ਹੈ।',
    'workflow.teaserFlow': 'ਬਣਾਇਆ ਗਿਆ → ਵੇਵ ਬ੍ਰਾਡਕਾਸਟ → ਐਟੌਮਿਕ ਕਲੇਮ → ਮੁਲਾਕਾਤ ਪੂਰੀ → ਬੰਦ।',
    'workflow.teaserCta': 'ਪੂਰੀ ਕਾਰਜ ਪ੍ਰਣਾਲੀ ਵੇਖੋ',
    'fallback.title': 'ਜੇ ਕੋਈ ਡਾਕਟਰ ਸਮੇਂ ਸਿਰ ਪੁਸ਼ਟੀ ਨਹੀਂ ਕਰਦਾ, ਤਾਂ ਮਰੀਜ਼ ਖੁਦ ਚੁਣਦਾ ਹੈ।',
    'fallback.body':
      'ਜਦੋਂ ਬ੍ਰਾਡਕਾਸਟ ਦਾ ਸਮਾਂ ਬਿਨਾਂ ਕਿਸੇ ਮਨਜ਼ੂਰੀ ਦੇ ਖਤਮ ਹੋ ਜਾਂਦਾ ਹੈ, ਤਾਂ ਰੈਫਰਲ ਆਪਣੇ ਆਪ ਮਰੀਜ਼-ਚੋਣ ਵਿਕਲਪ ਖੋਲ੍ਹ ਦਿੰਦਾ ਹੈ ਤਾਂ ਜੋ ਪਰਿਵਾਰ ਪਾਰਦਰਸ਼ੀ ਫੀਸਾਂ ਨਾਲ ਕਿਸੇ ਵੀ ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰ ਨੂੰ ਚੁਣ ਸਕਣ।',
    'fallback.cta': 'ਮਰੀਜ਼ ਪੋਰਟਲ ਵੇਖੋ',
    'emergency.title': 'ਐਮਰਜੈਂਸੀ ਸਥਿਤੀਆਂ ਬ੍ਰਾਡਕਾਸਟ ਕਤਾਰ ਨੂੰ ਬਾਈਪਾਸ ਕਰਦੀਆਂ ਹਨ।',
    'emergency.body':
      'ਐਮਰਜੈਂਸੀ ਰੈਫਰਲ ਵੇਵ ਟਾਈਮਰ ਛੱਡ ਕੇ ਤੁਰੰਤ ਸਿੱਧਾ ਹਸਪਤਾਲ ਹੈਂਡਓਵਰ ਲੌਗ ਕਰਦੇ ਹਨ। ਜਾਨਲੇਵਾ ਸਥਿਤੀ ਵਿੱਚ ਕਦੇ ਵੀ ਉਡੀਕ ਨਾ ਕਰੋ।',
    'continue.title': 'ਹੁਣੇ ਇੱਕ ਲਾਈਵ ਰੈਫਰਲ ਵੇਖੋ।',
    'continue.body': 'ਹਰ ਭੂਮਿਕਾ ਲਾਈਵ ਰੈਫਰਲ ਇੰਜਣ ਉੱਤੇ ਚੱਲਦੀ ਹੈ।',
    'footer.directory': 'ਤਸਦੀਕਸ਼ੁਦਾ ਡਾਇਰੈਕਟਰੀ',
    'footer.audit': 'ਗਵਰਨੈਂਸ ਆਡਿਟ',
    'common.backOverview': '← ਮੁੱਖ ਪੰਨੇ ਉੱਤੇ ਵਾਪਸ ਜਾਓ',
    'info.title': 'ਪਲੇਟਫਾਰਮ ਜਾਣਕਾਰੀ',
    'info.subtitle':
      'NHRF – ਰਾਸ਼ਟਰੀ ਸਿਹਤ ਰੈਫਰਲ ਪ੍ਰਣਾਲੀ, PixiClinic & Hospital ਵੱਲੋਂ ਸੰਚਾਲਿਤ। ਹਮਦਰਦੀ, ਸਨਮਾਨ ਅਤੇ ਨਿੱਘ ਨਾਲ ਪਰਿਵਾਰ-ਕੇਂਦਰਿਤ ਸਿਹਤ ਦੇਖਭਾਲ।',
    'info.aboutTitle': 'NHRF ਅਤੇ PixiClinic ਬਾਰੇ',
    'info.openWorkflow': 'ਵਿਸਥਾਰਤ ਕਾਰਜ ਪ੍ਰਣਾਲੀ ਖੋਲ੍ਹੋ',
    'info.patientSignIn': 'ਮਰੀਜ਼ ਡੈਮੋ',
    'workflow.pageTitle': 'NHRF ਕਾਰਜ ਪ੍ਰਣਾਲੀ',
    'workflow.pageSubtitle':
      'ਰੈਫਰਿੰਗ ਕਲੀਨਿਕ ਤੋਂ ਪੱਕੇ ਮਾਹਿਰ ਤੱਕ ਕਲੋਜ਼ਡ-ਲੂਪ ਰੈਫਰਲ ਕਿਵੇਂ ਚਲਦੇ ਹਨ, ਚਾਰੇ ਵਰਕਸਪੇਸ ਇੱਕ ਲਾਈਵ ਲੈਜਰ ਉੱਤੇ ਕਿਵੇਂ ਜੁੜੇ ਰਹਿੰਦੇ ਹਨ, ਅਤੇ ਮਨਜ਼ੂਰੀ ਤੱਕ ਮਰੀਜ਼ ਦਾ ਡਾਟਾ ਕਿਵੇਂ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦਾ ਹੈ।',
    'workflow.workspacesTitle': 'ਇੱਕ ਲਾਈਵ ਲੈਜਰ ਸਾਂਝਾ ਕਰਨ ਵਾਲੇ ਚਾਰ ਵਰਕਸਪੇਸ।',
    'workflow.privacyTitle': 'ਮਨਜ਼ੂਰੀ ਮਿਲਣ ਤੱਕ ਗੁਮਨਾਮ।',
    'shell.exitWorkspace': 'ਵਰਕਸਪੇਸ ਤੋਂ ਬਾਹਰ ਨਿਕਲੋ',
    'shell.demoRole': 'ਡੈਮੋ ਭੂਮਿਕਾ',
    'shell.language': 'ਭਾਸ਼ਾ',
  },
};

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function readInitialLanguage(): AppLanguage {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'pa') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }
  return 'en';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(readInitialLanguage);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  };

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: (key: string) => TRANSLATIONS[lang][key] ?? TRANSLATIONS.en[key] ?? key,
    }),
    [lang],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      t: (key: string) => TRANSLATIONS.en[key] ?? key,
    };
  }
  return ctx;
}
