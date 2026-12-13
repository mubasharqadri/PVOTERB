'use client';

import { useState, type SubmitEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  CircleCheck,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { LanguageSwitch, useLang } from './language';
import { feedback } from '@/lib/locale';
import { Brand } from './brand';
import { api, message } from './api';

type Mode = 'login' | 'forgot' | 'sent';
const copy = {
  en: {
    system: 'Voter Management System',
    welcome: 'Welcome back',
    subtitle: 'Sign in to your account to continue.',
    user: 'Username',
    pass: 'Password',
    userHint: 'Enter your username',
    passHint: 'Enter your password',
    remember: 'Remember me',
    forgot: 'Forgot password?',
    go: 'Sign in',
    secure: 'Authorized personnel only',
    rights: 'All rights reserved.',
    reset: 'Forgot password?',
    instructions: 'Enter your username to request a password reset from your system administrator.',
    request: 'Request password reset',
    sent: 'Request submitted',
    success:
      'If your account is active, your administrator will see a reset request. Contact them directly to confirm your identity and receive a temporary password.',
    back: 'Back to sign in',
    show: 'Show password',
    hide: 'Hide password',
    locked: 'Incorrect username or password, or account temporarily locked.',
    lang: 'Sign-in language',
  },
  ur: {
    system: 'ووٹر مینجمنٹ سسٹم',
    welcome: 'خوش آمدید',
    subtitle: 'جاری رکھنے کے لیے اپنے اکاؤنٹ میں سائن ان کریں۔',
    user: 'صارف کا نام',
    pass: 'پاس ورڈ',
    userHint: 'اپنا صارف نام درج کریں',
    passHint: 'اپنا پاس ورڈ درج کریں',
    remember: 'مجھے یاد رکھیں',
    forgot: 'پاس ورڈ بھول گئے؟',
    go: 'سائن ان کریں',
    secure: 'صرف مجاز عملے کے لیے',
    rights: 'جملہ حقوق محفوظ ہیں۔',
    reset: 'پاس ورڈ بھول گئے؟',
    instructions: 'نئے پاس ورڈ کے لیے اپنے منتظم کو درخواست بھیجنے کے لیے صارف کا نام درج کریں۔',
    request: 'درخواست بھیجیں',
    sent: 'درخواست بھیج دی گئی',
    success:
      'اگر آپ کا اکاؤنٹ فعال ہے تو آپ کے منتظم کو درخواست مل جائے گی۔ شناخت کی تصدیق اور عارضی پاس ورڈ کے لیے ان سے براہ راست رابطہ کریں۔',
    back: 'سائن ان پر واپس جائیں',
    show: 'پاس ورڈ دکھائیں',
    hide: 'پاس ورڈ چھپائیں',
    locked: 'صارف کا نام یا پاس ورڈ درست نہیں یا اکاؤنٹ عارضی طور پر بند ہے۔',
    lang: 'سائن ان کی زبان',
  },
};
export function Login() {
  const { locale, rtl } = useLang();
  const [mode, setMode] = useState<Mode>('login');
  const [show, setShow] = useState(false),
    [busy, setBusy] = useState(false);
  const [username, setUsername] = useState(''),
    [password, setPassword] = useState(''),
    [remember, setRemember] = useState(false),
    [error, setError] = useState('');
  const t = copy[locale];
  function switchMode(next: Mode) {
    setMode(next);
    setPassword('');
    setShow(false);
    setError('');
  }
  async function submit(e: SubmitEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        await api('login', { username, password, remember });
        window.location.replace('/');
      } else {
        await api('forgot', { username });
        switchMode('sent');
        setBusy(false);
      }
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <main className="login-page" lang={locale} dir="ltr">
      <section className="login-art" aria-label="Paradise VoteRoll">
        <div className="login-branding">
          <Brand hero />
          <div className="brand-caption">
            <i />
            <span>{t.system}</span>
            <i />
          </div>
        </div>
      </section>
      <section className="login-content" dir={rtl ? 'rtl' : 'ltr'}>
        <div className="lang-picker">
          <LanguageSwitch />
        </div>
        <form className="login-form" onSubmit={submit} aria-label={mode === 'login' ? t.go : t.reset}>
          {mode === 'sent' && (
            <span className="reset-icon">
              <CircleCheck size={32} />
            </span>
          )}
          <h1>{mode === 'login' ? t.welcome : mode === 'forgot' ? t.reset : t.sent}</h1>
          <p className="login-subtitle">
            {mode === 'login' ? t.subtitle : mode === 'forgot' ? t.instructions : t.success}
          </p>
          {mode !== 'sent' && (
            <>
              <label className="signin-field">
                <span>{t.user}</span>
                <div className="signin-input">
                  <UserRound />
                  <input
                    dir="auto"
                    name="username"
                    type="text"
                    placeholder={t.userHint}
                    autoCapitalize="none"
                    spellCheck={false}
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    required
                    maxLength={80}
                  />
                </div>
              </label>
              {mode === 'login' && (
                <>
                  <label className="signin-field">
                    <span>{t.pass}</span>
                    <div className="signin-input">
                      <LockKeyhole />
                      <input
                        name="password"
                        type={show ? 'text' : 'password'}
                        placeholder={t.passHint}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        maxLength={128}
                      />
                      <button
                        type="button"
                        aria-label={show ? t.hide : t.show}
                        aria-pressed={show}
                        className="reveal"
                        onClick={() => setShow(!show)}
                      >
                        {show ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                  </label>
                  <div className="signin-options">
                    <label className="remember">
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      <span>
                        <Check size={13} strokeWidth={3} />
                      </span>
                      {t.remember}
                    </label>
                    <button type="button" className="auth-link" onClick={() => switchMode('forgot')}>
                      {t.forgot}
                    </button>
                  </div>
                </>
              )}
              {error && (
                <div className="login-error" role="alert">
                  <CircleAlert size={17} />
                  {feedback(locale, error)}
                </div>
              )}
              <button className="signin-btn" type="submit" disabled={busy}>
                {mode === 'login' ? t.go : t.request}
                {busy ? (
                  <LoaderCircle size={19} className="spinning" />
                ) : rtl ? (
                  <ArrowLeft size={20} />
                ) : (
                  <ArrowRight size={20} />
                )}
              </button>
            </>
          )}
          {mode === 'login' ? (
            <div className="security-line">
              <ShieldCheck size={17} />
              {t.secure}
            </div>
          ) : (
            <button type="button" className="auth-link auth-back" onClick={() => switchMode('login')}>
              {rtl ? <ArrowRight size={17} /> : <ArrowLeft size={17} />}
              {t.back}
            </button>
          )}
        </form>
        <footer className="login-footer">
          <span dir="ltr">© {new Date().getFullYear()} Paradise VoteRoll.</span> {t.rights}
        </footer>
      </section>
    </main>
  );
}
