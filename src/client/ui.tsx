'use client';
import { useLang } from './language';
import { feedback, pageLabel, translate } from '@/lib/locale';

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SubmitEvent,
} from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  FileDown,
  FileSpreadsheet,
  FileText,
  Inbox,
  LoaderCircle,
  Printer,
  Search,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { Account, Action, Area, Menu, Page, ReportKey, Seat, VoterRow } from '@/lib/model';
import { initials } from '@/lib/model';
import { api, download, message, type Payload } from './api';

export type Option = Pick<VoterRow, 'id' | 'name' | 'number' | 'version' | 'seat' | 'constituencyId'>;
export type Overlay =
  | { kind: 'form'; id?: string }
  | { kind: 'view'; id: string }
  | { kind: 'transfer' | 'verify'; voter?: Option }
  | { kind: 'import' }
  | null;
export type AppContext = {
  me: Account;
  can: (area: Area, action?: Action) => boolean;
  go: (menu: Menu, options?: Record<string, string>) => void;
  start: Record<string, string>;
  pop: (value: Overlay) => void;
  notify: (msg: string, error?: boolean) => void;
  refresh: () => void;
  revision: number;
};
export const Context = createContext<AppContext | null>(null);
export function useApp() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error('Missing workspace');
  return ctx;
}
export function useData<T>(op: string, params: Payload = {}, enabled = true) {
  const { revision } = useApp();
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  const body = JSON.stringify(params),
    key = [op, body, revision, retry, enabled].join(':');
  useEffect(() => {
    if (!enabled) return;
    const c = new AbortController();
    const timer = setTimeout(
      () => {
        api<T>(op, JSON.parse(body), c.signal)
          .then((data) => {
            if (!c.signal.aborted) setResult({ key, data });
          })
          .catch((e) => {
            if (!c.signal.aborted) setResult({ key, error: message(e) });
          });
      },
      JSON.parse(body).q ? 240 : 0,
    );
    return () => {
      clearTimeout(timer);
      c.abort();
    };
  }, [op, key, body, enabled]);
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    loading: enabled && key !== result?.key,
    retry: () => setRetry((r) => r + 1),
  };
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await work();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
export function useDownload() {
  const { notify } = useApp();
  const { locale } = useLang();
  const [busy, setBusy] = useState(false);
  async function get(op: string, params: Payload = {}) {
    if (busy) return;
    setBusy(true);
    try {
      notify(await download(op, { ...params, locale }));
    } catch (e) {
      notify(message(e), true);
    } finally {
      setBusy(false);
    }
  }
  return { busy, get };
}
export type SeatOption = Pick<Seat, 'code' | 'name' | 'id'>;
export function useSeats() {
  return useData<SeatOption[]>('seatOptions');
}
export function SeatOptions({ items, skip }: { items?: SeatOption[]; skip?: string }) {
  return (
    <>
      {items
        ?.filter((i) => i.id !== skip)
        .map((i) => (
          <option key={i.id} value={i.id}>
            {i.code} · {i.name}
          </option>
        ))}
    </>
  );
}
export function IconButton({
  label,
  icon: Icon,
  onClick,
  danger = false,
  disabled = false,
}: {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  const { tx } = useLang();
  return (
    <button
      type="button"
      title={tx(label)}
      aria-label={tx(label)}
      className={'icon-btn' + (danger ? ' danger' : '')}
      onClick={onClick}
      disabled={disabled}
    >
      <Icon size={17} />
    </button>
  );
}
export function Heading({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children?: ReactNode;
}) {
  const { tx } = useLang();
  return (
    <div className="page-heading">
      <div>
        <h1>{tx(title)}</h1>
        <p>{tx(subtitle)}</p>
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}
export function Alert({ text, info = false }: { text?: string; info?: boolean }) {
  const { locale } = useLang();
  return text ? (
    <div className={'alert' + (info ? ' info' : '')} role={info ? 'status' : 'alert'}>
      <CircleAlert size={17} />
      <span>{feedback(locale, text)}</span>
    </div>
  ) : null;
}
export function Wait({ query }: { query: { loading: boolean; error?: string; retry: () => void } }) {
  const { tx } = useLang();
  if (query.error)
    return (
      <div className="wait">
        <Alert text={query.error} />
        <button type="button" className="btn small" onClick={query.retry}>
          {tx('Retry')}{' '}
        </button>
      </div>
    );
  return query.loading ? (
    <div role="status" className="wait">
      <LoaderCircle className="spinning" size={22} /> {tx('Loading…')}{' '}
    </div>
  ) : null;
}
export function Empty({
  icon: Icon = Inbox,
  title = 'No matching records',
  text = 'Try changing your search or filters.',
  children,
}: {
  icon?: LucideIcon;
  title?: string;
  text?: string;
  children?: ReactNode;
}) {
  const { tx } = useLang();
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon size={25} />
      </div>
      <h3>{tx(title)}</h3>
      <p>{tx(text)}</p>
      {children}
    </div>
  );
}
export function SearchField({
  value,
  change,
  hint = 'Search…',
}: {
  value: string;
  change: (s: string) => void;
  hint?: string;
}) {
  const { tx } = useLang();
  return (
    <label className="search-field">
      <Search size={17} />
      <input
        type="search"
        placeholder={tx(hint)}
        aria-label={tx(hint)}
        value={value}
        onChange={(e) => change(e.target.value)}
        maxLength={120}
      />
    </label>
  );
}
export function Pager({
  info,
  language,
  setPage,
}: {
  language?: 'en' | 'ur';
  info: Omit<Page<unknown>, 'rows'>;
  setPage: (page: number) => void;
}) {
  const { locale: appLocale } = useLang();
  const locale = language || appLocale;
  const { page, size, total } = info;
  const end = Math.max(1, Math.ceil(total / size));
  return (
    <div className="pager">
      <span>
        <bdi dir="ltr">{total ? `${(page - 1) * size + 1}–${Math.min(page * size, total)}` : '0'}</bdi>{' '}
        {locale === 'ur' ? 'از' : 'of'} {total.toLocaleString()}
      </span>
      <div className="actions">
        <IconButton
          icon={ChevronLeft}
          label={translate(locale, 'Previous page')}
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        />
        <span>{pageLabel(locale, page, end)}</span>
        <IconButton
          icon={ChevronRight}
          label={translate(locale, 'Next page')}
          disabled={page >= end}
          onClick={() => setPage(page + 1)}
        />
      </div>
    </div>
  );
}
export function Badge({ value }: { value: string }) {
  const { tx } = useLang();
  const tone = ['Active', 'Verified', 'Enabled', 'Yes', 'Linked'].includes(value)
    ? 'green'
    : ['Failed', 'Expired', 'Deceased', 'Disabled', 'Locked'].includes(value)
      ? 'red'
      : ['Queued', 'Pending', 'Reset requested', 'Due soon'].includes(value)
        ? 'amber'
        : '';
  return <span className={'badge ' + tone}>{tx(value)}</span>;
}
export function Person({ name, sub, action }: { name: string; sub?: string; action?: () => void }) {
  const inner = (
    <>
      <span className="avatar">{initials(name)}</span>
      <span className="person-info">
        <strong dir="auto">{name}</strong>
        {sub && <small dir="auto">{sub}</small>}
      </span>
    </>
  );
  return action ? (
    <button type="button" onClick={action} className="person">
      {inner}
    </button>
  ) : (
    <div className="person">{inner}</div>
  );
}
export function Modal({
  title,
  sub,
  close,
  children,
  footer,
  size = '',
  onSubmit,
}: {
  title: string;
  sub?: string;
  close?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'lg' | 'wide' | '';
  onSubmit?: (e: SubmitEvent<HTMLFormElement>) => void;
}) {
  const { tx } = useLang();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.showModal();
    return () => el.close();
  }, []);
  const inner = (
    <>
      <div className="modal-head">
        <div>
          <h2>{tx(title)}</h2>
          {sub && <p>{tx(sub)}</p>}
        </div>
        {close && <IconButton icon={X} label="Close dialog" onClick={close} />}
      </div>
      <div className="modal-content">{children}</div>
      {footer && <div className="modal-actions">{footer}</div>}
    </>
  );
  return (
    <dialog
      aria-label={tx(title)}
      className={`workspace-dialog ${size}`}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close?.();
      }}
      onClick={(e) => {
        if (!onSubmit && e.target === ref.current) close?.();
      }}
    >
      {onSubmit ? (
        <form onSubmit={onSubmit} className="modal-shell">
          {inner}
        </form>
      ) : (
        <div className="modal-shell">{inner}</div>
      )}
    </dialog>
  );
}
export function Cancel({ onClick, label = 'Cancel' }: { onClick: () => void; label?: string }) {
  const { tx } = useLang();
  return (
    <button type="button" className="btn" onClick={onClick}>
      {tx(label)}
    </button>
  );
}
export function Submit({
  busy,
  label = 'Save',
  icon: Icon,
}: {
  busy: boolean;
  label?: string;
  icon?: LucideIcon;
}) {
  const { tx } = useLang();
  return (
    <button type="submit" className="btn primary" disabled={busy}>
      {busy ? <LoaderCircle size={16} className="spinning" /> : Icon ? <Icon size={16} /> : null}
      {tx(label)}
    </button>
  );
}
export function Confirm({
  title,
  description,
  confirm = 'Delete',
  close,
  onConfirm,
  positive = false,
}: {
  title: string;
  description: string;
  confirm?: string;
  close: () => void;
  onConfirm: () => Promise<void>;
  positive?: boolean;
}) {
  const { tx } = useLang();
  const action = useAction();
  return (
    <Modal
      title={tx(title)}
      close={close}
      size="sm"
      footer={
        <>
          <Cancel onClick={close} />
          <button
            className={`btn ${positive ? 'primary' : 'destructive'}`}
            type="button"
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await onConfirm();
                close();
              })
            }
          >
            {action.busy && <LoaderCircle size={16} className="spinning" />}
            {tx(confirm)}
          </button>
        </>
      }
    >
      <div className="confirm-text">
        <AlertTriangle size={21} />
        <p>{description}</p>
      </div>
      <Alert text={action.error} />
    </Modal>
  );
}
export function Field({
  label,
  children,
  full = false,
  required = false,
  hint,
}: {
  label: string;
  children: ReactNode;
  full?: boolean;
  required?: boolean;
  hint?: string;
}) {
  const { tx } = useLang();
  return (
    <label className={'field' + (full ? ' full' : '')}>
      <span>
        {tx(label)}
        {required && <b> *</b>}
      </span>
      {children}
      {hint && <small>{tx(hint)}</small>}
    </label>
  );
}
export function Dates({
  start,
  end,
  change,
}: {
  start: string;
  end: string;
  change: (d: { start: string } | { end: string }) => void;
}) {
  const { tx } = useLang();
  return (
    <>
      <Field label="From">
        <input
          type="date"
          aria-label={tx('From')}
          value={start}
          onChange={(e) => change({ start: e.target.value })}
        />
      </Field>
      <Field label="Through">
        <input
          type="date"
          aria-label={tx('Through')}
          min={start || undefined}
          value={end}
          onChange={(e) => change({ end: e.target.value })}
        />
      </Field>
    </>
  );
}
export function ExportBar({
  kind,
  params,
  orientation,
  setOrientation,
  error,
}: {
  kind: ReportKey | 'audit' | 'voters';
  params: Payload;
  orientation: string;
  setOrientation: (s: string) => void;
  error?: (msg: string) => void;
}) {
  const { tx, reportLang, mask } = useLang();
  const { can, notify } = useApp();
  const [busy, setBusy] = useState('');
  if (!can(kind, 'print') && !can(kind, 'export')) return null;
  async function send(format: string) {
    setBusy(format);
    error?.('');
    try {
      const msg = await download('report', {
        ...params,
        kind,
        format,
        orientation,
        locale: reportLang,
        mask,
      });
      notify(msg);
    } catch (e) {
      if (error) error(message(e));
      else notify(message(e), true);
    } finally {
      setBusy('');
    }
  }
  return (
    <div className="actions export-bar">
      <select
        aria-label={tx('A4 orientation')}
        value={orientation}
        onChange={(e) => setOrientation(e.target.value)}
      >
        <option value="portrait">{tx('A4 portrait')}</option>
        <option value="landscape">{tx('A4 landscape')}</option>
      </select>
      {(
        [
          ['excel', 'Excel', FileSpreadsheet],
          ['csv', 'CSV', FileText],
          ['pdf', 'PDF', FileDown],
          ['print', 'Print', Printer],
        ] as const
      ).map(([format, label, Icon]) =>
        can(kind, format === 'excel' || format === 'csv' ? 'export' : 'print') ? (
          <button
            key={format}
            type="button"
            className={'btn' + (format === 'print' ? ' primary' : '')}
            disabled={!!busy}
            onClick={() => send(format)}
          >
            {busy === format ? <LoaderCircle size={16} className="spinning" /> : <Icon size={16} />}
            {tx(label)}
          </button>
        ) : null,
      )}
    </div>
  );
}
