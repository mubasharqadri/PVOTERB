'use client';
import { useLang } from './language';
import { LanguageSwitch } from './language';
import { builtIn, feedback } from '@/lib/locale';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  ChartNoAxesCombined,
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  UsersRound,
  MapPinned,
  Fingerprint,
  ShieldCheck,
  ScrollText,
  Users,
  CalendarDays,
  LogOut,
  ChevronRight,
  Menu as MenuIcon,
  KeyRound,
  CircleCheck,
  CircleAlert,
  X,
  type LucideIcon,
} from 'lucide-react';
import { allowed, reportKeys, modules, type Account, type Menu } from '@/lib/model';
import { Brand } from './brand';
import { api, message } from './api';
import { Context, type Overlay, Person, Modal, Alert, Field, Submit, useAction, IconButton } from './ui';
import { Dashboard } from './dashboard';
import { Directory, RegisterOverlay } from './directory';
import { Transfers, Verification, OperationDialog, Constituencies } from './operations';
import { UsersPage, RolesPage } from './administration';
import { Reports, AuditTrail, Manuals } from './outputs';

const pages = { ...modules, reports: 'Reports' };
const icons: Record<Menu, LucideIcon> = {
  dashboard: LayoutDashboard,
  voters: UsersRound,
  transfers: ArrowLeftRight,
  seats: MapPinned,
  identity: Fingerprint,
  reports: ChartNoAxesCombined,
  users: Users,
  roles: ShieldCheck,
  audit: ScrollText,
  docs: BookOpen,
};
const groups: { title: string; links: Menu[] }[] = [
  { title: 'Workspace', links: ['dashboard', 'voters', 'transfers', 'seats', 'identity'] },
  { title: 'Insights', links: ['reports', 'audit'] },
  { title: 'Administration', links: ['users', 'roles'] },
  { title: 'Resources', links: ['docs'] },
];
function permitted(me: Account, key: Menu) {
  return key === 'reports' ? reportKeys.some((k) => allowed(me, k)) : allowed(me, key);
}
function PasswordDialog({ close, exit }: { close?: () => void; exit: () => void }) {
  const { tx } = useLang();
  const action = useAction();
  return (
    <Modal
      title={close ? 'Change password' : 'Set a new password'}
      close={close}
      size="sm"
      sub="Use at least 12 characters. Other sessions will end."
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const password = d.get('password');
        if (password !== d.get('confirm')) {
          action.setError('The new passwords do not match.');
          return;
        }
        action.run(async () => {
          await api('changePassword', { password, current: d.get('current') });
          window.location.reload();
        });
      }}
      footer={
        <>
          <button type="button" className="btn" onClick={close || exit}>
            {tx(close ? 'Cancel' : 'Sign out')}
          </button>
          <Submit busy={action.busy} label="Save password" />
        </>
      }
    >
      <div className="stack">
        {[
          ['current', 'Current password'],
          ['password', 'New password'],
          ['confirm', 'Confirm new password'],
        ].map(([name, label]) => (
          <Field key={name} label={label}>
            <input
              name={name}
              required
              type="password"
              autoComplete={name === 'current' ? 'current-password' : 'new-password'}
              minLength={name === 'current' ? 1 : 12}
              maxLength={128}
            />
          </Field>
        ))}
        <Alert text={action.error} />
      </div>
    </Modal>
  );
}
export function Workspace({ account: me }: { account: Account }) {
  const { tx, locale } = useLang();
  const fallback = groups.flatMap((g) => g.links).find((k) => permitted(me, k)) || 'dashboard';
  const [menu, setMenu] = useState<Menu>(fallback);
  const [start, setStart] = useState<Record<string, string>>({});
  const [key, setKey] = useState(0),
    [revision, setRevision] = useState(0);
  const [closed, setClosed] = useState(false),
    [mobileOpen, setMobileOpen] = useState(false);
  const [password, setPassword] = useState(false),
    [overlay, pop] = useState<Overlay>(null);
  const [toast, setToast] = useState<{ msg: string; error: boolean } | null>(null);
  const [leaving, setLeaving] = useState(false);
  const notice = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((msg: string, error = false) => {
    if (notice.current) clearTimeout(notice.current);
    setToast({ msg, error });
    notice.current = setTimeout(() => setToast(null), 4500);
  }, []);
  function go(k: Menu, options: Record<string, string> = {}) {
    if (!permitted(me, k)) return;
    setMobileOpen(false);
    setMenu(k);
    setStart(options);
    pop(null);
    setKey((n) => n + 1);
    const hash = `#${k}`;
    if (window.location.hash !== hash) window.history.pushState(null, '', hash);
    window.scrollTo(0, 0);
  }
  async function exit() {
    try {
      setLeaving(true);
      await api('logout');
      window.location.replace('/');
    } catch (e) {
      setLeaving(false);
      notify(message(e), true);
    }
  }
  useEffect(() => {
    function nav() {
      const k = window.location.hash.slice(1) as Menu;
      setMenu(Object.hasOwn(pages, k) && permitted(me, k) ? k : fallback);
      setStart({});
      setKey((n) => n + 1);
      pop(null);
      setMobileOpen(false);
    }
    function expired() {
      window.location.replace('/');
    }
    function returned(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload();
    }
    function closeMenu(e: KeyboardEvent) {
      if (e.key === 'Escape') setMobileOpen(false);
    }
    function check() {
      if (document.visibilityState === 'visible')
        api<Account>('session')
          .then((s) => {
            if (s.id !== me.id || s.roleId !== me.roleId || s.mustChange !== me.mustChange)
              window.location.reload();
          })
          .catch(() => {});
    }
    if (window.location.hash) void Promise.resolve().then(nav);
    const ping = setInterval(check, 60000);
    const timer = setTimeout(expired, Math.max(0, me.expires - Date.now() + 500));
    window.addEventListener('popstate', nav);
    window.addEventListener('vr-expired', expired);
    window.addEventListener('pageshow', returned);
    document.addEventListener('visibilitychange', check);
    document.addEventListener('keydown', closeMenu);
    return () => {
      clearInterval(ping);
      clearTimeout(timer);
      if (notice.current) clearTimeout(notice.current);
      window.removeEventListener('popstate', nav);
      window.removeEventListener('vr-expired', expired);
      window.removeEventListener('pageshow', returned);
      document.removeEventListener('visibilitychange', check);
      document.removeEventListener('keydown', closeMenu);
    };
  }, [me, fallback]);
  if (leaving) return <div className="wait">{tx('Signing out…')}</div>;
  const views = {
    dashboard: Dashboard,
    voters: Directory,
    transfers: Transfers,
    seats: Constituencies,
    identity: Verification,
    reports: Reports,
    users: UsersPage,
    roles: RolesPage,
    audit: AuditTrail,
    docs: Manuals,
  };
  const Active = views[menu];
  return (
    <Context.Provider
      value={{
        me,
        can: (area, act) => allowed(me, area, act),
        go,
        start,
        pop,
        notify,
        refresh: () => setRevision((n) => n + 1),
        revision,
      }}
    >
      <div
        lang={locale}
        dir={locale === 'ur' ? 'rtl' : 'ltr'}
        className={`workspace ${closed ? 'sidebar-closed' : ''} ${mobileOpen ? 'sidebar-open' : ''}`}
      >
        {!me.mustChange && (
          <>
            {mobileOpen && (
              <button
                aria-label={tx('Dismiss sidebar')}
                className="nav-backdrop"
                onClick={() => setMobileOpen(false)}
              />
            )}
            <aside className="sidebar">
              <div className="sidebar-brand">
                <Brand />
                <button
                  type="button"
                  className="icon-btn mobile-only"
                  aria-label={tx('Close menu')}
                  onClick={() => setMobileOpen(false)}
                >
                  <X size={20} />
                </button>
              </div>
              <nav aria-label={tx('Main menu')}>
                {groups.map((g) => {
                  const visible = g.links.filter((k) => permitted(me, k));
                  if (!visible.length) return null;
                  return (
                    <div className="nav-group" key={tx(g.title)}>
                      <span>{tx(g.title)}</span>
                      {visible.map((k) => {
                        const Icon = icons[k];
                        return (
                          <button
                            type="button"
                            key={k}
                            className={menu === k ? 'active' : ''}
                            aria-current={menu === k ? 'page' : undefined}
                            onClick={() => go(k)}
                          >
                            <Icon size={18} />
                            {tx(pages[k])}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>
              <div className="nav-bottom">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setPassword(true);
                  }}
                >
                  <KeyRound size={17} />
                  {tx('Change password')}{' '}
                </button>
                <button type="button" onClick={exit}>
                  <LogOut size={17} />
                  {tx('Sign out')}{' '}
                </button>
              </div>
            </aside>
            <div className="workspace-body">
              <header className="topbar">
                <div className="breadcrumbs">
                  <button
                    type="button"
                    className="icon-btn desktop-only"
                    onClick={() => setClosed(!closed)}
                    title={tx(closed ? 'Open sidebar' : 'Close sidebar')}
                    aria-label={tx(closed ? 'Open sidebar' : 'Close sidebar')}
                  >
                    {closed ? <PanelLeftOpen size={20} /> : <PanelLeftClose size={20} />}
                  </button>
                  <button
                    type="button"
                    aria-label={tx('Open menu')}
                    onClick={() => setMobileOpen(true)}
                    className="icon-btn mobile-only"
                  >
                    <MenuIcon size={21} />
                  </button>
                  <span className="crumb-root">{tx('Workspace')}</span>
                  <ChevronRight className="crumb-root" size={14} />
                  <b>{tx(pages[menu])}</b>
                </div>
                <div className="top-right">
                  <LanguageSwitch />
                  <span className="work-date">
                    <CalendarDays size={16} />
                    {new Date().toLocaleDateString(locale === 'ur' ? 'ur-PK' : 'en-GB', {
                      timeZone: 'Asia/Karachi',
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                  <Person
                    name={me.username === 'admin' ? builtIn(locale, me.name) : me.name}
                    sub={builtIn(locale, me.role)}
                    action={() => setPassword(true)}
                  />
                  <IconButton label="Sign out" icon={LogOut} onClick={exit} />
                </div>
              </header>
              <main className="workspace-main" key={key}>
                {permitted(me, menu) ? (
                  <Active />
                ) : (
                  <Alert text="No menu is assigned to this role. Contact your administrator." />
                )}
              </main>
            </div>
          </>
        )}
        {(me.mustChange || password) && (
          <PasswordDialog close={me.mustChange ? undefined : () => setPassword(false)} exit={exit} />
        )}
        {overlay &&
          (overlay.kind === 'transfer' || overlay.kind === 'verify' ? (
            <OperationDialog mode={overlay.kind} voter={overlay.voter} />
          ) : (
            <RegisterOverlay overlay={overlay} />
          ))}
        {toast && (
          <div className={'toast' + (toast.error ? ' error' : '')} role="status">
            {toast.error ? <CircleAlert size={18} /> : <CircleCheck size={18} />}
            <span>{feedback(locale, toast.msg)}</span>
            <button type="button" aria-label={tx('Dismiss message')} onClick={() => setToast(null)}>
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
