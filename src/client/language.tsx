'use client';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Globe } from 'lucide-react';
import type { Locale } from '@/lib/model';
import { direction, translate } from '@/lib/locale';

type Language = {
  locale: Locale;
  choose: (l: Locale) => void;
  reportLang: Locale;
  setReportLang: (l: Locale) => void;
  guideLang: Locale;
  setGuideLang: (l: Locale) => void;
  mask: boolean;
  setMask: (on: boolean) => void;
};
const Languages = createContext<Language | null>(null);
export function LanguageProvider({ initial, children }: { initial: Locale; children: ReactNode }) {
  const [locale, change] = useState(initial);
  const [reportLang, setReportLang] = useState(initial),
    [guideLang, setGuideLang] = useState(initial),
    [mask, setMask] = useState(false);
  function choose(l: Locale) {
    const secure = location.protocol === 'https:' ? '; Secure; SameSite=None; Partitioned' : '; SameSite=Lax';
    document.cookie = `vr_language=${l}; Path=/; Max-Age=31536000${secure}`;
    document.documentElement.lang = l;
    document.documentElement.dir = direction(l);
    document.title = `Paradise VoteRoll — ${translate(l, 'Voter Management System')}`;
    change(l);
    setGuideLang(l);
    setReportLang(l);
  }
  return (
    <Languages.Provider
      value={{ locale, choose, reportLang, setReportLang, guideLang, setGuideLang, mask, setMask }}
    >
      {children}
    </Languages.Provider>
  );
}
export function useLang() {
  const data = useContext(Languages);
  if (!data) throw new Error('Language provider is missing');
  return { ...data, rtl: data.locale === 'ur', tx: (key: string) => translate(data.locale, key) };
}
export function LanguageSwitch({ scope = 'display' }: { scope?: 'display' | 'report' | 'guide' }) {
  const { tx, locale, choose, reportLang, setReportLang, guideLang, setGuideLang } = useLang();
  const [title, value, set] =
    scope === 'report'
      ? (['Report language', reportLang, setReportLang] as const)
      : scope === 'guide'
        ? (['Guide language', guideLang, setGuideLang] as const)
        : (['Display language', locale, choose] as const);
  return (
    <div className={'language-control ' + scope} role="group" aria-label={tx(title)}>
      {scope !== 'display' && <span className="switch-label">{tx(title)}</span>}
      <div className="language-pair" dir="ltr">
        {scope === 'display' && <Globe aria-hidden="true" size={16} />}
        {(['en', 'ur'] as const).map((l) => (
          <button
            type="button"
            lang={l}
            dir={direction(l)}
            key={l}
            aria-pressed={value === l}
            onClick={() => set(l)}
          >
            {l === 'en' ? 'English' : 'اردو'}
          </button>
        ))}
      </div>
    </div>
  );
}
