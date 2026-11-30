import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'en' | 'hi';

const STR = {
  en: {
    heroTitle: 'All Your PDF & Document Tools in One Place',
    heroSub: 'Free, fast and private. Most tools run right in your browser, so your files never leave your device.',
    search: 'Search tools…', dropHere: 'Drop files here or tap to choose', dropHint: 'PDF, JPG, PNG, WebP · up to {mb} MB',
    popular: 'Popular Tools', allTools: 'All Tools', recent: 'Recently Used', howItWorks: 'How It Works',
    step1: 'Choose a tool', step1d: 'Pick from 50+ PDF, image and CSC tools.',
    step2: 'Add your files', step2d: 'Drag & drop or select from phone or computer.',
    step3: 'Download', step3d: 'Get the result instantly. Nothing is stored.',
    privacyTitle: 'Privacy & Security', privacy1: 'On-device processing', privacy1d: 'Browser tools never upload your files.',
    privacy2: 'Auto-delete on server', privacy2d: 'Server conversions are deleted right after processing, even on error.',
    privacy3: 'No sign-up', privacy3d: 'Every tool is free. No account needed.',
    process: 'Process', processing: 'Processing…', cancel: 'Cancel', download: 'Download', downloadAll: 'Download all (ZIP)',
    startOver: 'Start over', addMore: 'Add more files', remove: 'Remove', onDevice: 'Runs on your device', needsServer: 'Uses secure server',
    aiOptional: 'Needs AI setup', serverNotice: 'This tool uploads your file to our server over HTTPS. It is deleted automatically after processing.',
    serverDown: 'Server conversion is not available right now (backend offline or not configured). Browser tools still work.',
    notFound: 'Tool not found', home: 'Home', about: 'About', contact: 'Contact', privacyPolicy: 'Privacy Policy', terms: 'Terms',
    toolDisabled: 'This tool is currently disabled by the administrator.', noResults: 'No tools match your search.',
    original: 'Original', result: 'Result', saved: 'saved', open: 'Open'
  },
  hi: {
    heroTitle: 'आपके सभी PDF और डॉक्यूमेंट टूल एक ही जगह',
    heroSub: 'मुफ़्त, तेज़ और सुरक्षित। ज़्यादातर टूल आपके ब्राउज़र में ही चलते हैं, फ़ाइलें आपके डिवाइस से बाहर नहीं जातीं।',
    search: 'टूल खोजें…', dropHere: 'फ़ाइलें यहाँ छोड़ें या चुनने के लिए टैप करें', dropHint: 'PDF, JPG, PNG, WebP · अधिकतम {mb} MB',
    popular: 'लोकप्रिय टूल', allTools: 'सभी टूल', recent: 'हाल में उपयोग किए', howItWorks: 'यह कैसे काम करता है',
    step1: 'टूल चुनें', step1d: '50+ PDF, इमेज और CSC टूल में से चुनें।',
    step2: 'फ़ाइल जोड़ें', step2d: 'ड्रैग-ड्रॉप करें या फ़ोन/कंप्यूटर से चुनें।',
    step3: 'डाउनलोड करें', step3d: 'तुरंत परिणाम पाएँ। कुछ भी सेव नहीं होता।',
    privacyTitle: 'गोपनीयता और सुरक्षा', privacy1: 'डिवाइस पर प्रोसेसिंग', privacy1d: 'ब्राउज़र टूल फ़ाइल अपलोड नहीं करते।',
    privacy2: 'सर्वर पर ऑटो-डिलीट', privacy2d: 'सर्वर फ़ाइलें प्रोसेसिंग के तुरंत बाद हटाई जाती हैं।',
    privacy3: 'साइन-अप नहीं', privacy3d: 'सभी टूल मुफ़्त हैं, खाता ज़रूरी नहीं।',
    process: 'प्रोसेस करें', processing: 'प्रोसेस हो रहा है…', cancel: 'रद्द करें', download: 'डाउनलोड', downloadAll: 'सभी डाउनलोड (ZIP)',
    startOver: 'फिर से शुरू करें', addMore: 'और फ़ाइलें जोड़ें', remove: 'हटाएँ', onDevice: 'आपके डिवाइस पर', needsServer: 'सुरक्षित सर्वर',
    aiOptional: 'AI सेटअप ज़रूरी', serverNotice: 'यह टूल आपकी फ़ाइल HTTPS से सर्वर पर भेजता है। प्रोसेसिंग के बाद यह अपने आप हट जाती है।',
    serverDown: 'सर्वर कन्वर्ज़न अभी उपलब्ध नहीं है। ब्राउज़र टूल काम करते रहेंगे।',
    notFound: 'टूल नहीं मिला', home: 'होम', about: 'हमारे बारे में', contact: 'संपर्क', privacyPolicy: 'गोपनीयता नीति', terms: 'नियम व शर्तें',
    toolDisabled: 'यह टूल अभी एडमिन द्वारा बंद है।', noResults: 'कोई टूल नहीं मिला।',
    original: 'मूल', result: 'परिणाम', saved: 'बचत', open: 'खोलें'
  }
} as const;

export type StrKey = keyof typeof STR.en;

interface Ctx { lang: Lang; setLang: (l: Lang) => void; t: (k: StrKey, vars?: Record<string, string | number>) => string; dark: boolean; setDark: (d: boolean) => void }
const I18n = createContext<Ctx>(null as any);

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('gpt.lang') as Lang) || 'en');
  const [dark, setDark] = useState(() => localStorage.getItem('gpt.dark') === '1' || (!localStorage.getItem('gpt.dark') && matchMedia('(prefers-color-scheme: dark)').matches));
  useEffect(() => { localStorage.setItem('gpt.lang', lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { localStorage.setItem('gpt.dark', dark ? '1' : '0'); document.documentElement.classList.toggle('dark', dark); }, [dark]);
  const t = (k: StrKey, vars?: Record<string, string | number>) => {
    let s: string = STR[lang][k] ?? STR.en[k];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  };
  return <I18n.Provider value={{ lang, setLang, t, dark, setDark }}>{children}</I18n.Provider>;
}
export const useApp = () => useContext(I18n);
