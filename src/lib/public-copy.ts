import type { AppLanguage } from './i18n.tsx';
import type { DemoPersonaKey } from '../types/nhfr.ts';

export interface RouteStopCopy {
  id: string;
  label: string;
  summary: string;
  visibility: string;
}

export interface RoleViewCopy {
  persona: DemoPersonaKey;
  label: string;
  heading: string;
  description: string;
  sees: string[];
  action: string;
}

export interface WorkflowCopy {
  routeTitle: string;
  routeSubtitle: string;
  workspacesSubtitle: string;
  privacyBody: string;
  privacyDetail: string;
  duringBroadcast: string;
  duringList: string[];
  afterConfirmation: string;
  afterList: string[];
  pillars: { title: string; body: string }[];
  infoMission: string;
  infoValues: string;
  infoTaglines: string;
}

export const ROUTE_STOPS_BY_LANG: Record<AppLanguage, RouteStopCopy[]> = {
  en: [
    {
      id: 'created',
      label: 'Created',
      summary:
        'Referring clinician records explicit patient consent, urgency, anonymized triage summary, and optional prescription image.',
      visibility: 'Consent recorded. Prescription stays encrypted.',
    },
    {
      id: 'broadcast',
      label: 'Wave broadcast',
      summary:
        'Matching NMC-verified specialists in the chosen city and radius receive the anonymized summary at the same time.',
      visibility: 'No patient name, phone number, or ABHA ID leaves the room.',
    },
    {
      id: 'claim',
      label: 'Atomic claim',
      summary:
        'The first specialist to accept wins an atomic lock. Every other offer closes automatically so two hospitals never double-book.',
      visibility: 'Full notes and 15-minute signed prescription unlock for the winner only.',
    },
    {
      id: 'attended',
      label: 'Visit attended',
      summary:
        'The receiving team marks the patient as attended when they arrive at the facility, updating the referring clinician and patient.',
      visibility: 'Live status syncs across every workspace.',
    },
    {
      id: 'closed',
      label: 'Closed',
      summary:
        'A short outcome summary returns to the referring clinician and the patient, completing the closed-loop referral record.',
      visibility: 'Append-only audit trail retained for governance review.',
    },
  ],
  hi: [
    {
      id: 'created',
      label: 'बनाया गया',
      summary:
        'रेफरिंग चिकित्सक मरीज़ की स्पष्ट सहमति, गंभीरता, गुमनाम ट्राइएज सारांश और वैकल्पिक प्रिस्क्रिप्शन छवि दर्ज करते हैं।',
      visibility: 'सहमति दर्ज की गई। प्रिस्क्रिप्शन एन्क्रिप्टेड रहता है।',
    },
    {
      id: 'broadcast',
      label: 'वेव ब्रॉडकास्ट',
      summary:
        'चुने गए शहर और दायरे में समान NMC-सत्यापित विशेषज्ञों को एक ही समय में गुमनाम सारांश मिलता है।',
      visibility: 'मरीज़ का नाम, फ़ोन नंबर या ABHA आईडी साझा नहीं होती।',
    },
    {
      id: 'claim',
      label: 'एटॉमिक क्लेम',
      summary:
        'स्वीकार करने वाला पहला विशेषज्ञ एटॉमिक लॉक जीतता है। अन्य सभी ऑफ़र अपने आप बंद हो जाते हैं ताकि दो अस्पताल डबल-बुक न करें।',
      visibility: 'पूरे नोट्स और 15-मिनट का साइन किया हुआ प्रिस्क्रिप्शन केवल विजेता के लिए खुलता है।',
    },
    {
      id: 'attended',
      label: 'विज़िट संपन्न',
      summary:
        'मरीज़ के अस्पताल पहुँचने पर प्राप्तकर्ता टीम उसे उपस्थित चिह्नित करती है, जिससे रेफरिंग डॉक्टर और मरीज़ को तुरंत अपडेट मिलता है।',
      visibility: 'लाइव स्थिति हर कार्यस्थल पर सिंक होती है।',
    },
    {
      id: 'closed',
      label: 'बंद',
      summary:
        'एक संक्षिप्त परिणाम सारांश रेफरिंग डॉक्टर और मरीज़ को भेजा जाता है, जिससे क्लोज़्ड-लूप रेफरल पूरा होता है।',
      visibility: 'गवर्नेंस समीक्षा के लिए अपेंड-ओनली ऑडिट लॉग सुरक्षित रहता है।',
    },
  ],
  pa: [
    {
      id: 'created',
      label: 'ਬਣਾਇਆ ਗਿਆ',
      summary:
        'ਰੈਫਰਿੰਗ ਡਾਕਟਰ ਮਰੀਜ਼ ਦੀ ਸਪੱਸ਼ਟ ਸਹਿਮਤੀ, ਗੰਭੀਰਤਾ, ਗੁਮਨਾਮ ਟ੍ਰਾਈਏਜ ਸਾਰ ਅਤੇ ਵਿਕਲਪਿਕ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਤਸਵੀਰ ਦਰਜ ਕਰਦੇ ਹਨ।',
      visibility: 'ਸਹਿਮਤੀ ਦਰਜ ਹੋ ਗਈ। ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਐਨਕ੍ਰਿਪਟਡ ਰਹਿੰਦਾ ਹੈ।',
    },
    {
      id: 'broadcast',
      label: 'ਵੇਵ ਬ੍ਰਾਡਕਾਸਟ',
      summary:
        'ਚੁਣੇ ਗਏ ਸ਼ਹਿਰ ਅਤੇ ਘੇਰੇ ਵਿੱਚ ਮੇਲ ਖਾਂਦੇ NMC-ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰਾਂ ਨੂੰ ਇੱਕੋ ਸਮੇਂ ਗੁਮਨਾਮ ਸਾਰ ਮਿਲਦਾ ਹੈ।',
      visibility: 'ਮਰੀਜ਼ ਦਾ ਨਾਮ, ਫ਼ੋਨ ਨੰਬਰ ਜਾਂ ABHA ਆਈਡੀ ਬਾਹਰ ਨਹੀਂ ਜਾਂਦੀ।',
    },
    {
      id: 'claim',
      label: 'ਐਟੌਮਿਕ ਕਲੇਮ',
      summary:
        'ਸਵੀਕਾਰ ਕਰਨ ਵਾਲਾ ਪਹਿਲਾ ਮਾਹਿਰ ਐਟੌਮਿਕ ਲੌਕ ਜਿੱਤਦਾ ਹੈ। ਬਾਕੀ ਸਾਰੇ ਆਫ਼ਰ ਆਪਣੇ ਆਪ ਬੰਦ ਹੋ ਜਾਂਦੇ ਹਨ ਤਾਂ ਜੋ ਦੋ ਹਸਪਤਾਲ ਡਬਲ-ਬੁੱਕ ਨਾ ਕਰਨ।',
      visibility: 'ਪੂਰੇ ਨੋਟਸ ਅਤੇ 15-ਮਿੰਟ ਦਾ ਸਾਈਨ ਕੀਤਾ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਸਿਰਫ਼ ਜੇਤੂ ਲਈ ਖੁੱਲ੍ਹਦਾ ਹੈ।',
    },
    {
      id: 'attended',
      label: 'ਮੁਲਾਕਾਤ ਪੂਰੀ',
      summary:
        'ਮਰੀਜ਼ ਦੇ ਹਸਪਤਾਲ ਪਹੁੰਚਣ ਉੱਤੇ ਪ੍ਰਾਪਤਕਰਤਾ ਟੀਮ ਉਸਨੂੰ ਹਾਜ਼ਰ ਦਰਜ ਕਰਦੀ ਹੈ, ਜਿਸ ਨਾਲ ਰੈਫਰਿੰਗ ਡਾਕਟਰ ਅਤੇ ਮਰੀਜ਼ ਨੂੰ ਤੁਰੰਤ ਅਪਡੇਟ ਮਿਲਦਾ ਹੈ।',
      visibility: 'ਲਾਈਵ ਸਥਿਤੀ ਹਰ ਵਰਕਸਪੇਸ ਵਿੱਚ ਸਿੰਕ ਹੁੰਦੀ ਹੈ।',
    },
    {
      id: 'closed',
      label: 'ਬੰਦ',
      summary:
        'ਇੱਕ ਸੰਖੇਪ ਨਤੀਜਾ ਸਾਰ ਰੈਫਰਿੰਗ ਡਾਕਟਰ ਅਤੇ ਮਰੀਜ਼ ਨੂੰ ਭੇਜਿਆ ਜਾਂਦਾ ਹੈ, ਜਿਸ ਨਾਲ ਕਲੋਜ਼ਡ-ਲੂਪ ਰੈਫਰਲ ਪੂਰਾ ਹੁੰਦਾ ਹੈ।',
      visibility: 'ਗਵਰਨੈਂਸ ਸਮੀਖਿਆ ਲਈ ਅਪੈਂਡ-ਓਨਲੀ ਆਡਿਟ ਲੌਗ ਸੁਰੱਖਿਅਤ ਰਹਿੰਦਾ ਹੈ।',
    },
  ],
};

export const ROLE_VIEWS_BY_LANG: Record<AppLanguage, RoleViewCopy[]> = {
  en: [
    {
      persona: 'dr_sharma',
      label: 'Referring doctor',
      heading: 'Send once, watch the pool respond live.',
      description:
        'Replace one-to-one phone calls with wave-based targeting across verified specialists. Track notified, viewed, declined, and info-requested counts in real time.',
      sees: [
        'Patient record, consent checkbox, and prescription upload',
        'Live countdown timer with demo timeout trigger',
        'Assigned specialist details and closed-loop outcome note',
      ],
      action: 'Open doctor console',
    },
    {
      persona: 'dr_patel',
      label: 'Receiving specialist',
      heading: 'Triage fast, claim atomically.',
      description:
        'Review clean anonymized summaries sorted by urgency. One tap claims the case via database lock, declines with a reason, or asks the referring doctor a question.',
      sees: [
        'Anonymized age, sex, city, specialty, and triage summary',
        'Online availability toggle for incoming broadcasts',
        'Unlocked patient details and lightbox prescription after accept',
      ],
      action: 'Open incoming pool',
    },
    {
      persona: 'patient_aarav',
      label: 'Patient portal',
      heading: 'Know where care stands at every step.',
      description:
        'Follow a five-step tracker from creation to closure. If no specialist accepts before the window ends, choose any verified doctor yourself without restarting.',
      sees: [
        'Five-step referral journey with live countdown',
        'Confirmed doctor, facility address, phone, and OPD fee',
        'Consent scope record and direct specialist fallback picker',
      ],
      action: 'Open patient tracker',
    },
    {
      persona: 'nhfr_admin',
      label: 'NHRS governance',
      heading: 'Verify credentials, tune rules, audit everything.',
      description:
        'Onboard and verify clinicians before they enter broadcast pools. Adjust default wave sizes and fallback deadlines without touching referral records.',
      sees: [
        'Verification queue with NMC registration and add-doctor flow',
        'Wave size, escalation interval, and timeout rules',
        'Complaints desk and append-only global audit log',
      ],
      action: 'Open admin console',
    },
  ],
  hi: [
    {
      persona: 'dr_sharma',
      label: 'रेफरिंग डॉक्टर',
      heading: 'एक बार भेजें, पूल की लाइव प्रतिक्रिया देखें।',
      description:
        'एक-एक फ़ोन कॉल की जगह सत्यापित विशेषज्ञों को वेव-आधारित ब्रॉडकास्ट भेजें। सूचित, देखे गए, अस्वीकृत और जानकारी माँगे गए आंकड़ों को रीयल-टाइम में ट्रैक करें।',
      sees: [
        'मरीज़ रिकॉर्ड, सहमति चेकबॉक्स और प्रिस्क्रिप्शन अपलोड',
        'डेमो टाइमआउट ट्रिगर के साथ लाइव काउंटडाउन टाइमर',
        'नियुक्त विशेषज्ञ विवरण और क्लोज़्ड-लूप परिणाम नोट',
      ],
      action: 'डॉक्टर कंसोल खोलें',
    },
    {
      persona: 'dr_patel',
      label: 'प्राप्तकर्ता विशेषज्ञ',
      heading: 'तेज़ ट्राइएज करें, एटॉमिक क्लेम करें।',
      description:
        'गंभीरता के क्रम में साफ़ गुमनाम सारांश की समीक्षा करें। एक टैप में डेटाबेस लॉक के साथ केस क्लेम करें, कारण सहित अस्वीकार करें, या प्रश्न पूछें।',
      sees: [
        'गुमनाम उम्र, लिंग, शहर, विशेषज्ञता और ट्राइएज सारांश',
        'आने वाले ब्रॉडकास्ट के लिए ऑनलाइन उपलब्धता टॉगल',
        'स्वीकृति के बाद अनलॉक मरीज़ विवरण और प्रिस्क्रिप्शन',
      ],
      action: 'आने वाला पूल खोलें',
    },
    {
      persona: 'patient_aarav',
      label: 'मरीज़ पोर्टल',
      heading: 'हर कदम पर अपनी देखभाल की स्थिति जानें।',
      description:
        'निर्माण से समापन तक पाँच-चरणीय ट्रैकर का पालन करें। यदि समय समाप्त होने से पहले कोई विशेषज्ञ स्वीकार नहीं करता, तो बिना दोबारा शुरू किए स्वयं डॉक्टर चुनें।',
      sees: [
        'लाइव काउंटडाउन के साथ पाँच-चरणीय रेफरल यात्रा',
        'पुष्ट डॉक्टर, अस्पताल का पता, फ़ोन और OPD शुल्क',
        'सहमति रिकॉर्ड और प्रत्यक्ष विशेषज्ञ चयन विकल्प',
      ],
      action: 'मरीज़ ट्रैकर खोलें',
    },
    {
      persona: 'nhfr_admin',
      label: 'NHRS गवर्नेंस',
      heading: 'क्रेडेंशियल सत्यापित करें, नियम तय करें, ऑडिट करें।',
      description:
        'ब्रॉडकास्ट पूल में प्रवेश से पहले चिकित्सकों को सत्यापित करें। रेफरल रिकॉर्ड बदले बिना वेव आकार और समय-सीमा नियम समायोजित करें।',
      sees: [
        'NMC पंजीकरण और डॉक्टर जोड़ने के साथ सत्यापन कतार',
        'वेव आकार, एस्केलेशन अंतराल और टाइमआउट नियम',
        'शिकायत डेस्क और अपेंड-ओनली ग्लोबल ऑडिट लॉग',
      ],
      action: 'एडमिन कंसोल खोलें',
    },
  ],
  pa: [
    {
      persona: 'dr_sharma',
      label: 'ਰੈਫਰਿੰਗ ਡਾਕਟਰ',
      heading: 'ਇੱਕ ਵਾਰ ਭੇਜੋ, ਪੂਲ ਦਾ ਲਾਈਵ ਜਵਾਬ ਵੇਖੋ।',
      description:
        'ਇੱਕ-ਇੱਕ ਫ਼ੋਨ ਕਾਲ ਦੀ ਥਾਂ ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰਾਂ ਨੂੰ ਵੇਵ-ਆਧਾਰਿਤ ਬ੍ਰਾਡਕਾਸਟ ਭੇਜੋ। ਸੂਚਿਤ, ਵੇਖੇ ਗਏ, ਰੱਦ ਅਤੇ ਜਾਣਕਾਰੀ ਮੰਗੇ ਅੰਕੜੇ ਰੀਅਲ-ਟਾਈਮ ਵਿੱਚ ਟਰੈਕ ਕਰੋ।',
      sees: [
        'ਮਰੀਜ਼ ਰਿਕਾਰਡ, ਸਹਿਮਤੀ ਚੈੱਕਬਾਕਸ ਅਤੇ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਅਪਲੋਡ',
        'ਡੈਮੋ ਟਾਈਮਆਉਟ ਟ੍ਰਿਗਰ ਨਾਲ ਲਾਈਵ ਕਾਊਂਟਡਾਊਨ ਟਾਈਮਰ',
        'ਨਿਯੁਕਤ ਮਾਹਿਰ ਵੇਰਵੇ ਅਤੇ ਕਲੋਜ਼ਡ-ਲੂਪ ਨਤੀਜਾ ਨੋਟ',
      ],
      action: 'ਡਾਕਟਰ ਕੰਸੋਲ ਖੋਲ੍ਹੋ',
    },
    {
      persona: 'dr_patel',
      label: 'ਪ੍ਰਾਪਤਕਰਤਾ ਮਾਹਿਰ',
      heading: 'ਤੇਜ਼ ਟ੍ਰਾਈਏਜ ਕਰੋ, ਐਟੌਮਿਕ ਕਲੇਮ ਕਰੋ।',
      description:
        'ਗੰਭੀਰਤਾ ਅਨੁਸਾਰ ਸਾਫ਼ ਗੁਮਨਾਮ ਸਾਰ ਵੇਖੋ। ਇੱਕ ਟੈਪ ਨਾਲ ਡਾਟਾਬੇਸ ਲੌਕ ਰਾਹੀਂ ਕੇਸ ਕਲੇਮ ਕਰੋ, ਕਾਰਨ ਸਮੇਤ ਇਨਕਾਰ ਕਰੋ ਜਾਂ ਸਵਾਲ ਪੁੱਛੋ।',
      sees: [
        'ਗੁਮਨਾਮ ਉਮਰ, ਲਿੰਗ, ਸ਼ਹਿਰ, ਮਾਹਿਰਤਾ ਅਤੇ ਟ੍ਰਾਈਏਜ ਸਾਰ',
        'ਆਉਣ ਵਾਲੇ ਬ੍ਰਾਡਕਾਸਟ ਲਈ ਆਨਲਾਈਨ ਉਪਲਬਧਤਾ ਟੌਗਲ',
        'ਮਨਜ਼ੂਰੀ ਤੋਂ ਬਾਅਦ ਅਨਲੌਕ ਮਰੀਜ਼ ਵੇਰਵੇ ਅਤੇ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ',
      ],
      action: 'ਆਉਣ ਵਾਲਾ ਪੂਲ ਖੋਲ੍ਹੋ',
    },
    {
      persona: 'patient_aarav',
      label: 'ਮਰੀਜ਼ ਪੋਰਟਲ',
      heading: 'ਹਰ ਕਦਮ ਉੱਤੇ ਆਪਣੀ ਦੇਖਭਾਲ ਦੀ ਸਥਿਤੀ ਜਾਣੋ।',
      description:
        'ਬਣਾਉਣ ਤੋਂ ਬੰਦ ਹੋਣ ਤੱਕ ਪੰਜ-ਪੜਾਅ ਟਰੈਕਰ ਵੇਖੋ। ਜੇ ਸਮਾਂ ਮੁੱਕਣ ਤੋਂ ਪਹਿਲਾਂ ਕੋਈ ਮਾਹਿਰ ਮਨਜ਼ੂਰ ਨਾ ਕਰੇ ਤਾਂ ਬਿਨਾਂ ਦੁਬਾਰਾ ਸ਼ੁਰੂ ਕੀਤੇ ਖੁਦ ਡਾਕਟਰ ਚੁਣੋ।',
      sees: [
        'ਲਾਈਵ ਕਾਊਂਟਡਾਊਨ ਨਾਲ ਪੰਜ-ਪੜਾਅ ਰੈਫਰਲ ਯਾਤਰਾ',
        'ਪੱਕਾ ਡਾਕਟਰ, ਹਸਪਤਾਲ ਦਾ ਪਤਾ, ਫ਼ੋਨ ਅਤੇ OPD ਫੀਸ',
        'ਸਹਿਮਤੀ ਰਿਕਾਰਡ ਅਤੇ ਸਿੱਧਾ ਮਾਹਿਰ ਚੁਣਨ ਦਾ ਵਿਕਲਪ',
      ],
      action: 'ਮਰੀਜ਼ ਟਰੈਕਰ ਖੋਲ੍ਹੋ',
    },
    {
      persona: 'nhfr_admin',
      label: 'NHRS ਗਵਰਨੈਂਸ',
      heading: 'ਯੋਗਤਾਵਾਂ ਤਸਦੀਕ ਕਰੋ, ਨਿਯਮ ਤੈਅ ਕਰੋ, ਆਡਿਟ ਕਰੋ।',
      description:
        'ਬ੍ਰਾਡਕਾਸਟ ਪੂਲ ਵਿੱਚ ਸ਼ਾਮਲ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਡਾਕਟਰਾਂ ਨੂੰ ਤਸਦੀਕ ਕਰੋ। ਰੈਫਰਲ ਰਿਕਾਰਡ ਛੇੜੇ ਬਿਨਾਂ ਵੇਵ ਆਕਾਰ ਅਤੇ ਸਮਾਂ-ਸੀਮਾ ਨਿਯਮ ਬਦਲੋ।',
      sees: [
        'NMC ਰਜਿਸਟ੍ਰੇਸ਼ਨ ਅਤੇ ਡਾਕਟਰ ਜੋੜਨ ਨਾਲ ਤਸਦੀਕ ਕਤਾਰ',
        'ਵੇਵ ਆਕਾਰ, ਐਸਕੇਲੇਸ਼ਨ ਅੰਤਰਾਲ ਅਤੇ ਟਾਈਮਆਉਟ ਨਿਯਮ',
        'ਸ਼ਿਕਾਇਤ ਡੈਸਕ ਅਤੇ ਅਪੈਂਡ-ਓਨਲੀ ਗਲੋਬਲ ਆਡਿਟ ਲੌਗ',
      ],
      action: 'ਐਡਮਿਨ ਕੰਸੋਲ ਖੋਲ੍ਹੋ',
    },
  ],
};

export const WORKFLOW_COPY_BY_LANG: Record<AppLanguage, WorkflowCopy> = {
  en: {
    routeTitle: 'Every referral follows one visible route.',
    routeSubtitle:
      'Select a stop along the path to inspect what changes and which details stay locked at that stage.',
    workspacesSubtitle:
      'Instead of fragmented phone calls, WhatsApp messages, and paper slips, every participant reads and updates the exact same referral record—scoped strictly to their role and stage permissions.',
    privacyBody:
      'Unchosen specialists never see personal identifiers or prescription photos. Access unlocks strictly for the clinician who claims the case or is selected by the patient.',
    privacyDetail:
      'Before any broadcast leaves the referring clinic, explicit patient consent is logged. Only minimal clinical triage context is shared with matching NMC-verified specialists in the wave. Once a single specialist accepts—winning an atomic database lock—all other open offers close automatically so sensitive records are never exposed to multiple facilities.',
    duringBroadcast: 'During broadcast',
    duringList: [
      'Age, sex, city, and specialty',
      'Clinical urgency level',
      'Anonymized triage summary',
      'Whether a prescription is attached',
    ],
    afterConfirmation: 'After confirmation',
    afterList: [
      'Full patient name, phone, and ABHA ID',
      'Complete clinical notes and short message',
      '15-minute signed prescription URL',
      'Direct referring clinician contact',
    ],
    pillars: [
      {
        title: 'Explicit patient consent',
        body: 'Every referral requires a recorded consent confirmation before the broadcast begins, defining the scope of data shared with the receiving clinician.',
      },
      {
        title: 'Time-limited signed URLs',
        body: 'Uploaded prescription images remain encrypted and are only served via 15-minute signed URLs to the assigned specialist after acceptance.',
      },
      {
        title: 'Append-only audit trail',
        body: 'Every broadcast, view, decline, atomic claim, fallback choice, and outcome note is permanently logged for NHRS governance review.',
      },
    ],
    infoMission:
      '“For the doctors, by the doctors, and with the doctors.” Our expert team is here to provide thoughtful, evidence-based care for your entire family—connecting referring clinicians, NMC-verified specialists, patients, and governance teams on one transparent, consent-first referral network.',
    infoValues: 'Empathy · Comfort · Expertise · Family · Hope',
    infoTaglines: '“Care with a Gentle Touch” · “Healing Begins with Comfort”',
  },
  hi: {
    routeTitle: 'हर रेफरल एक स्पष्ट मार्ग का पालन करता है।',
    routeSubtitle:
      'यह देखने के लिए कि उस चरण में क्या बदलता है और कौन से विवरण लॉक रहते हैं, पथ पर किसी भी पड़ाव को चुनें।',
    workspacesSubtitle:
      'बिखरे हुए फ़ोन कॉल, WhatsApp संदेशों और कागज़ी पर्चियों के बजाय, हर प्रतिभागी एक ही रेफरल रिकॉर्ड पढ़ता और अपडेट करता है—केवल अपनी भूमिका और अनुमतियों के अनुसार।',
    privacyBody:
      'अचयनित विशेषज्ञ कभी भी व्यक्तिगत पहचान या प्रिस्क्रिप्शन फ़ोटो नहीं देखते। पहुंच केवल उस चिकित्सक के लिए खुलती है जो केस क्लेम करता है या जिसे मरीज़ चुनता है।',
    privacyDetail:
      'रेफरिंग क्लिनिक से कोई भी ब्रॉडकास्ट जाने से पहले मरीज़ की स्पष्ट सहमति दर्ज की जाती है। केवल न्यूनतम ट्राइएज जानकारी ही समान NMC-सत्यापित विशेषज्ञों के साथ साझा होती है। एक विशेषज्ञ के स्वीकार करते ही अन्य सभी ऑफ़र स्वचालित रूप से बंद हो जाते हैं।',
    duringBroadcast: 'ब्रॉडकास्ट के दौरान',
    duringList: [
      'आयु, लिंग, शहर और विशेषज्ञता',
      'क्लिनिकल गंभीरता स्तर',
      'गुमनाम ट्राइएज सारांश',
      'क्या प्रिस्क्रिप्शन संलग्न है',
    ],
    afterConfirmation: 'पुष्टि के बाद',
    afterList: [
      'मरीज़ का पूरा नाम, फ़ोन और ABHA आईडी',
      'संपूर्ण क्लिनिकल नोट्स और संक्षिप्त संदेश',
      '15-मिनट का साइन किया हुआ प्रिस्क्रिप्शन URL',
      'रेफरिंग चिकित्सक से सीधा संपर्क',
    ],
    pillars: [
      {
        title: 'स्पष्ट मरीज़ सहमति',
        body: 'ब्रॉडकास्ट शुरू होने से पहले हर रेफरल के लिए दर्ज सहमति पुष्टि आवश्यक है, जो साझा डेटा का दायरा तय करती है।',
      },
      {
        title: 'समय-सीमित साइन किए गए URL',
        body: 'अपलोड की गई प्रिस्क्रिप्शन छवियाँ एन्क्रिप्टेड रहती हैं और स्वीकृति के बाद केवल 15 मिनट के साइन URL से दिखाई देती हैं।',
      },
      {
        title: 'अपेंड-ओनली ऑडिट ट्रेल',
        body: 'हर ब्रॉडकास्ट, व्यू, अस्वीकृति, एटॉमिक क्लेम, फ़ॉलबैक चयन और परिणाम नोट गवर्नेंस समीक्षा के लिए स्थायी रूप से लॉग होता है।',
      },
    ],
    infoMission:
      '“डॉक्टरों के लिए, डॉक्टरों द्वारा, और डॉक्टरों के साथ।” हमारी विशेषज्ञ टीम आपके पूरे परिवार के लिए सोच-समझकर, प्रमाण-आधारित देखभाल प्रदान करने के लिए यहाँ है—रेफरिंग चिकित्सकों, NMC-सत्यापित विशेषज्ञों, मरीज़ों और गवर्नेंस टीमों को एक पारदर्शी नेटवर्क से जोड़ते हुए।',
    infoValues: 'सहानुभूति · आराम · विशेषज्ञता · परिवार · आशा',
    infoTaglines: '“स्नेहपूर्ण देखभाल” · “उपचार आराम से शुरू होता है”',
  },
  pa: {
    routeTitle: 'ਹਰ ਰੈਫਰਲ ਇੱਕ ਸਪੱਸ਼ਟ ਰਸਤੇ ਦੀ ਪਾਲਣਾ ਕਰਦਾ ਹੈ।',
    routeSubtitle:
      'ਇਹ ਵੇਖਣ ਲਈ ਕਿ ਉਸ ਪੜਾਅ ਉੱਤੇ ਕੀ ਬਦਲਦਾ ਹੈ ਅਤੇ ਕਿਹੜੇ ਵੇਰਵੇ ਲੌਕ ਰਹਿੰਦੇ ਹਨ, ਰਸਤੇ ਦਾ ਕੋਈ ਵੀ ਪੜਾਅ ਚੁਣੋ।',
    workspacesSubtitle:
      'ਵੱਖ-ਵੱਖ ਫ਼ੋਨ ਕਾਲਾਂ, WhatsApp ਸੁਨੇਹਿਆਂ ਅਤੇ ਕਾਗਜ਼ੀ ਪਰਚੀਆਂ ਦੀ ਥਾਂ, ਹਰ ਭਾਗੀਦਾਰ ਇੱਕੋ ਰੈਫਰਲ ਰਿਕਾਰਡ ਪੜ੍ਹਦਾ ਅਤੇ ਅਪਡੇਟ ਕਰਦਾ ਹੈ—ਸਿਰਫ਼ ਆਪਣੀ ਭੂਮਿਕਾ ਅਤੇ ਇਜਾਜ਼ਤਾਂ ਅਨੁਸਾਰ।',
    privacyBody:
      'ਅਣਚੁਣੇ ਮਾਹਿਰ ਕਦੇ ਵੀ ਨਿੱਜੀ ਪਛਾਣ ਜਾਂ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਫ਼ੋਟੋਆਂ ਨਹੀਂ ਵੇਖਦੇ। ਪਹੁੰਚ ਸਿਰਫ਼ ਉਸ ਡਾਕਟਰ ਲਈ ਖੁੱਲ੍ਹਦੀ ਹੈ ਜੋ ਕੇਸ ਕਲੇਮ ਕਰਦਾ ਹੈ ਜਾਂ ਜਿਸਨੂੰ ਮਰੀਜ਼ ਚੁਣਦਾ ਹੈ।',
    privacyDetail:
      'ਰੈਫਰਿੰਗ ਕਲੀਨਿਕ ਤੋਂ ਕੋਈ ਵੀ ਬ੍ਰਾਡਕਾਸਟ ਨਿਕਲਣ ਤੋਂ ਪਹਿਲਾਂ ਮਰੀਜ਼ ਦੀ ਸਪੱਸ਼ਟ ਸਹਿਮਤੀ ਦਰਜ ਕੀਤੀ ਜਾਂਦੀ ਹੈ। ਸਿਰਫ਼ ਘੱਟੋ-ਘੱਟ ਟ੍ਰਾਈਏਜ ਜਾਣਕਾਰੀ ਹੀ NMC-ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰਾਂ ਨਾਲ ਸਾਂਝੀ ਕੀਤੀ ਜਾਂਦੀ ਹੈ। ਇੱਕ ਮਾਹਿਰ ਦੇ ਮਨਜ਼ੂਰ ਕਰਦੇ ਹੀ ਬਾਕੀ ਸਾਰੇ ਆਫ਼ਰ ਆਪਣੇ ਆਪ ਬੰਦ ਹੋ ਜਾਂਦੇ ਹਨ।',
    duringBroadcast: 'ਬ੍ਰਾਡਕਾਸਟ ਦੌਰਾਨ',
    duringList: [
      'ਉਮਰ, ਲਿੰਗ, ਸ਼ਹਿਰ ਅਤੇ ਮਾਹਿਰਤਾ',
      'ਕਲੀਨਿਕਲ ਗੰਭੀਰਤਾ ਪੱਧਰ',
      'ਗੁਮਨਾਮ ਟ੍ਰਾਈਏਜ ਸਾਰ',
      'ਕੀ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਨਾਲ ਹੈ',
    ],
    afterConfirmation: 'ਪੁਸ਼ਟੀ ਤੋਂ ਬਾਅਦ',
    afterList: [
      'ਮਰੀਜ਼ ਦਾ ਪੂਰਾ ਨਾਮ, ਫ਼ੋਨ ਅਤੇ ABHA ਆਈਡੀ',
      'ਪੂਰੇ ਕਲੀਨਿਕਲ ਨੋਟਸ ਅਤੇ ਸੰਖੇਪ ਸੁਨੇਹਾ',
      '15-ਮਿੰਟ ਦਾ ਸਾਈਨ ਕੀਤਾ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ URL',
      'ਰੈਫਰਿੰਗ ਡਾਕਟਰ ਨਾਲ ਸਿੱਧਾ ਸੰਪਰਕ',
    ],
    pillars: [
      {
        title: 'ਸਪੱਸ਼ਟ ਮਰੀਜ਼ ਸਹਿਮਤੀ',
        body: 'ਬ੍ਰਾਡਕਾਸਟ ਸ਼ੁਰੂ ਹੋਣ ਤੋਂ ਪਹਿਲਾਂ ਹਰ ਰੈਫਰਲ ਲਈ ਦਰਜ ਸਹਿਮਤੀ ਪੁਸ਼ਟੀ ਲਾਜ਼ਮੀ ਹੈ, ਜੋ ਸਾਂਝੇ ਡਾਟੇ ਦਾ ਘੇਰਾ ਤੈਅ ਕਰਦੀ ਹੈ।',
      },
      {
        title: 'ਸਮਾਂ-ਸੀਮਿਤ ਸਾਈਨ ਕੀਤੇ URL',
        body: 'ਅਪਲੋਡ ਕੀਤੀਆਂ ਪ੍ਰਿਸਕ੍ਰਿਪਸ਼ਨ ਤਸਵੀਰਾਂ ਐਨਕ੍ਰਿਪਟਡ ਰਹਿੰਦੀਆਂ ਹਨ ਅਤੇ ਮਨਜ਼ੂਰੀ ਤੋਂ ਬਾਅਦ ਸਿਰਫ਼ 15 ਮਿੰਟ ਦੇ ਸਾਈਨ URL ਰਾਹੀਂ ਖੁੱਲ੍ਹਦੀਆਂ ਹਨ।',
      },
      {
        title: 'ਅਪੈਂਡ-ਓਨਲੀ ਆਡਿਟ ਟ੍ਰੇਲ',
        body: 'ਹਰ ਬ੍ਰਾਡਕਾਸਟ, ਵਿਊ, ਇਨਕਾਰ, ਐਟੌਮਿਕ ਕਲੇਮ, ਫ਼ਾਲਬੈਕ ਚੋਣ ਅਤੇ ਨਤੀਜਾ ਨੋਟ ਗਵਰਨੈਂਸ ਸਮੀਖਿਆ ਲਈ ਸਥਾਈ ਤੌਰ ਉੱਤੇ ਲੌਗ ਹੁੰਦਾ ਹੈ।',
      },
    ],
    infoMission:
      '“ਡਾਕਟਰਾਂ ਲਈ, ਡਾਕਟਰਾਂ ਵੱਲੋਂ, ਅਤੇ ਡਾਕਟਰਾਂ ਦੇ ਨਾਲ।” ਸਾਡੀ ਮਾਹਿਰ ਟੀਮ ਤੁਹਾਡੇ ਪੂਰੇ ਪਰਿਵਾਰ ਲਈ ਸੋਚ-ਸਮਝ ਕੇ, ਪ੍ਰਮਾਣ-ਆਧਾਰਿਤ ਦੇਖਭਾਲ ਦੇਣ ਲਈ ਇੱਥੇ ਹੈ—ਰੈਫਰਿੰਗ ਡਾਕਟਰਾਂ, NMC-ਤਸਦੀਕਸ਼ੁਦਾ ਮਾਹਿਰਾਂ, ਮਰੀਜ਼ਾਂ ਅਤੇ ਗਵਰਨੈਂਸ ਟੀਮਾਂ ਨੂੰ ਇੱਕ ਪਾਰਦਰਸ਼ੀ ਨੈੱਟਵਰਕ ਉੱਤੇ ਜੋੜਦੀ ਹੈ।',
    infoValues: 'ਹਮਦਰਦੀ · ਆਰਾਮ · ਮਾਹਿਰਤਾ · ਪਰਿਵਾਰ · ਉਮੀਦ',
    infoTaglines: '“ਨਰਮ ਛੋਹ ਨਾਲ ਦੇਖਭਾਲ” · “ਇਲਾਜ ਆਰਾਮ ਨਾਲ ਸ਼ੁਰੂ ਹੁੰਦਾ ਹੈ”',
  },
};
