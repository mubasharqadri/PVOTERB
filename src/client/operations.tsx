'use client';
import { useLang } from './language';

import { useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Ban,
  ExternalLink,
  FileBadge,
  Fingerprint,
  IdCard,
  MapPinned,
  Pencil,
  Plus,
  RefreshCw,
  ScanFace,
  Send,
  ShieldCheck,
  Trash2,
  X,
  UsersRound,
} from 'lucide-react';
import {
  type Page,
  type Seat,
  type Move,
  type Check as VerificationRecord,
  type Method,
  provinces,
  methods,
  outcomes,
  today,
  refNo,
  fmtDate,
  fmtTime,
} from '@/lib/model';
import { api } from './api';
import {
  type Option,
  Alert,
  Badge,
  Cancel,
  Confirm,
  Dates,
  Empty,
  Field,
  Heading,
  IconButton,
  Modal,
  Pager,
  Person,
  SearchField,
  SeatOptions,
  Submit,
  useAction,
  useApp,
  useData,
  useSeats,
  Wait,
} from './ui';

export function SeatEditor({
  seat,
  close,
  saved,
}: {
  seat?: Seat;
  close: () => void;
  saved?: (id: string) => void;
}) {
  const { tx } = useLang();
  const { refresh, notify } = useApp();
  const action = useAction();
  return (
    <Modal
      title={seat ? 'Edit constituency' : 'Add constituency'}
      sub="Use a unique code that matches your Excel lists."
      close={close}
      onSubmit={(e) => {
        e.preventDefault();
        const values = Object.fromEntries(new FormData(e.currentTarget));
        action.run(async () => {
          const record = await api<{ id: string }>('saveSeat', { id: seat?.id, ...values });
          if (saved) saved(record.id);
          else refresh();
          notify(seat ? 'Constituency updated.' : 'Constituency created.');
          close();
        });
      }}
      footer={
        <>
          <Cancel onClick={close} />
          <Submit busy={action.busy} label={seat ? 'Save changes' : 'Add constituency'} />
        </>
      }
    >
      <div className="form-grid">
        <Field label="Code" required>
          <input
            required
            maxLength={24}
            name="code"
            placeholder={tx('e.g. NA-100')}
            defaultValue={seat?.code}
          />
        </Field>
        <Field label="Name" required>
          <input
            required
            name="name"
            defaultValue={seat?.name}
            maxLength={120}
            placeholder={tx('Constituency name')}
          />
        </Field>
        <Field label="District" required>
          <input required name="district" defaultValue={seat?.district} maxLength={80} />
        </Field>
        <Field label="Province / region" required>
          <select name="province" required defaultValue={seat?.province || ''}>
            <option value="">{tx('Select region')}</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {tx(p)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Alert text={action.error} />
    </Modal>
  );
}
export function Constituencies() {
  const { tx, locale } = useLang();
  const { can, go, notify, refresh } = useApp();
  const query = useData<Seat[]>('seats');
  const [edit, setEdit] = useState<Seat | null | undefined>(undefined),
    [del, setDel] = useState<Seat>(),
    [q, setQ] = useState('');
  const items = query.data?.filter((s) =>
    [s.name, s.code, s.district, s.province].join(' ').toLowerCase().includes(q.toLowerCase()),
  );
  return (
    <>
      <Heading
        title="Constituencies"
        subtitle="Manage the electoral areas used in voter registration and transfers."
      >
        {can('seats', 'add') && (
          <button className="btn primary" onClick={() => setEdit(null)}>
            <Plus size={16} />
            {tx('Add constituency')}{' '}
          </button>
        )}
      </Heading>
      <section className="card">
        <div className="filters">
          <SearchField value={q} change={setQ} hint="Search by code, name or region" />
          <span className="result-count">
            {items?.length || 0} {locale === 'ur' ? 'حلقے' : 'constituencies'}
          </span>
        </div>
        <Wait query={query} />
        {items &&
          (items.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tx('Code')}</th>
                    <th>{tx('Constituency')}</th>
                    <th>{tx('District')}</th>
                    <th>{tx('Province / region')}</th>
                    <th>{tx('Voters')}</th>
                    <th className="right">{tx('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <span className="code">{s.code}</span>
                      </td>
                      <td>
                        <strong>{s.name}</strong>
                      </td>
                      <td>{s.district}</td>
                      <td>{tx(s.province)}</td>
                      <td>{s.count}</td>
                      <td>
                        <div className="row-actions">
                          {can('voters') && (
                            <IconButton
                              label="View voters"
                              icon={UsersRound}
                              onClick={() => go('voters', { seat: s.id })}
                            />
                          )}
                          {can('seats', 'update') && (
                            <IconButton label="Edit constituency" icon={Pencil} onClick={() => setEdit(s)} />
                          )}
                          {can('seats', 'delete') && (
                            <IconButton
                              label="Delete constituency"
                              icon={Trash2}
                              danger
                              onClick={() => setDel(s)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              icon={MapPinned}
              title="No constituencies found"
              text={q ? 'Try another search.' : 'Add a constituency to start registering voters.'}
            />
          ))}
      </section>
      {edit !== undefined && <SeatEditor seat={edit || undefined} close={() => setEdit(undefined)} />}
      {del && (
        <Confirm
          title="Delete constituency?"
          description={
            locale === 'ur'
              ? `${del.code} · ${del.name} حذف کریں؟ جس حلقے سے ووٹر یا منتقلی منسلک ہو اسے حذف نہیں کیا جا سکتا۔`
              : `Remove ${del.code} · ${del.name}? Constituencies with linked registrations or transfers cannot be deleted.`
          }
          close={() => setDel(undefined)}
          onConfirm={async () => {
            await api('deleteSeat', { id: del.id });
            notify('Constituency deleted.');
            refresh();
          }}
        />
      )}
    </>
  );
}
function VoterPicker({
  value,
  change,
  mode,
}: {
  value?: Option;
  change: (v?: Option) => void;
  mode: 'transfer' | 'verify';
}) {
  const { tx } = useLang();
  const [q, setQ] = useState('');
  const list = useData<Option[]>(
    'lookup',
    { q, scope: mode === 'transfer' ? 'transfers' : 'identity' },
    !value && !!q.trim(),
  );
  if (value)
    return (
      <div className="selected-person">
        <Person name={value.name} sub={`${refNo(value.number)} · ${value.seat}`} />
        <IconButton
          icon={X}
          label="Choose another voter"
          onClick={() => {
            setQ('');
            change();
          }}
        />
      </div>
    );
  return (
    <div className="voter-picker">
      <SearchField value={q} change={setQ} hint="Find voter by name, CNIC or voter number" />
      {q.trim() && (
        <div className="matches">
          <Wait query={list} />
          {list.data?.map((v) => (
            <button type="button" key={v.id} onClick={() => change(v)}>
              <Person name={v.name} sub={`${refNo(v.number)} · ${v.seat}`} />
              <Plus size={16} />
            </button>
          ))}
          {list.data?.length === 0 && <p>{tx('No matching eligible voters.')}</p>}
        </div>
      )}
    </div>
  );
}
const methodIcons = { cnic: IdCard, face: ScanFace, thumb: Fingerprint };
function TransferFields({ selected }: { selected?: Option }) {
  const { tx } = useLang();
  const seats = useSeats();
  return (
    <>
      <Alert text={seats.error} />
      <div className="form-grid">
        <Field label="Current constituency">
          <input readOnly value={selected?.seat || tx('Select a voter')} />
        </Field>
        <Field label="New constituency" required>
          <select required name="toId" defaultValue="">
            <option value="">{tx('Select new seat')}</option>
            <SeatOptions items={seats.data} skip={selected?.constituencyId} />
          </select>
        </Field>
        <Field label="Transfer date" required>
          <input type="date" name="date" defaultValue={today()} max={today()} required />
        </Field>
        <Field label="Reference number">
          <input name="reference" maxLength={80} />
        </Field>
        <Field label="Reason / notes" full>
          <textarea name="note" rows={2} maxLength={300} />
        </Field>
      </div>
      <Alert
        info
        text="The voter’s current constituency will change. The previous and new seats will be kept in transfer history."
      />
    </>
  );
}
export function OperationDialog({ mode, voter }: { mode: 'transfer' | 'verify'; voter?: Option }) {
  const { tx } = useLang();
  const [selected, change] = useState(voter),
    [method, setMethod] = useState<Method>('cnic');
  const { pop, refresh, notify, go } = useApp();
  const close = () => pop(null);
  const action = useAction();
  const move = mode === 'transfer';
  return (
    <Modal
      title={move ? 'Transfer vote' : 'New verification request'}
      sub={
        move ? 'Record a move between constituencies.' : 'Choose the identity check authorized by this voter.'
      }
      close={close}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        if (!selected) {
          action.setError('Search for and select a voter.');
          return;
        }
        action.run(async () => {
          const target = { voterId: selected.id, version: selected.version };
          if (move) {
            await api('transfer', { ...target, ...Object.fromEntries(data) });
            notify('Vote transferred. The registration and transfer history are updated.');
            go('transfers');
          } else {
            await api('queueCheck', { ...target, method, consent: data.get('consent') === 'on' });
            notify('Consent recorded. Request queued for the authorized provider.');
            go('identity');
          }
          refresh();
          close();
        });
      }}
      footer={
        <>
          <Cancel onClick={close} />
          <Submit
            busy={action.busy}
            icon={move ? ArrowLeftRight : ShieldCheck}
            label={move ? 'Transfer vote' : 'Queue request'}
          />
        </>
      }
    >
      <div className="stack">
        <div>
          <div className="field-title">
            {tx('Voter')} <b>*</b>
          </div>
          <VoterPicker value={selected} change={change} mode={mode} />
        </div>
        {move ? (
          <TransferFields selected={selected} />
        ) : (
          <>
            <div className="methods">
              {(Object.keys(methods) as Method[]).map((k) => {
                const Icon = methodIcons[k];
                return (
                  <button type="button" key={k} aria-pressed={method === k} onClick={() => setMethod(k)}>
                    <Icon size={24} />
                    {tx(methods[k])}
                  </button>
                );
              })}
            </div>
            <p className="soft-note">
              {tx(
                method === 'cnic'
                  ? 'CNIC checks require an authorized NADRA verification service.'
                  : 'Live recognition must be completed on an approved provider device. No biometric samples are stored here.',
              )}{' '}
              {tx('Queuing alone does not verify a voter.')}{' '}
            </p>
            <label className="check-row">
              <input type="checkbox" name="consent" required />
              {tx(
                'I have obtained and documented the voter’s explicit consent for this check and the secure transfer of their CNIC to the provider.',
              )}{' '}
            </label>
          </>
        )}
        <Alert text={action.error} />
      </div>
    </Modal>
  );
}
export function Transfers() {
  const { tx, locale } = useLang();
  const { can, pop, go } = useApp();
  const seats = useSeats();
  const [filters, set] = useState({ q: '', seat: '', page: 1, start: '', end: '' });
  const change = (obj: Partial<typeof filters>) => set({ ...filters, ...obj, page: 1 });
  const query = useData<Page<Move>>('transfers', filters);
  const d = query.data;
  return (
    <>
      <Heading
        title="Vote transfers"
        subtitle="Track constituency changes without losing the previous registration."
      >
        {can('movements') && (
          <button className="btn" onClick={() => go('reports', { kind: 'movements' })}>
            <FileBadge size={16} />
            {tx('View report')}{' '}
          </button>
        )}
        {can('transfers', 'add') && (
          <button className="btn primary" onClick={() => pop({ kind: 'transfer' })}>
            <ArrowLeftRight size={16} />
            {tx('Transfer vote')}{' '}
          </button>
        )}
      </Heading>
      <div className="card">
        <div className="filters with-dates">
          <SearchField value={filters.q} change={(q) => change({ q })} hint="Search voter name or CNIC" />
          <select
            aria-label={tx('Constituency')}
            value={filters.seat}
            onChange={(e) => change({ seat: e.target.value })}
          >
            <option value="">{tx('All constituencies')}</option>
            <SeatOptions items={seats.data} />
          </select>
          <Dates start={filters.start} end={filters.end} change={change} />
        </div>
        <Wait query={query} />
        {d &&
          (d.rows.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tx('Voter')}</th>
                    <th>{tx('Transfer')}</th>
                    <th>{tx('Date')}</th>
                    <th>{tx('Reference')}</th>
                    <th>{tx('Recorded by')}</th>
                    <th>{tx('Notes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <Person
                          name={t.name}
                          sub={refNo(t.number)}
                          action={can('voters') ? () => pop({ kind: 'view', id: t.voterId }) : undefined}
                        />
                      </td>
                      <td>
                        <span className="route">
                          <b>{t.from}</b>
                          <ArrowRight size={14} />
                          <b>{t.to}</b>
                        </span>
                      </td>
                      <td>{fmtDate(t.date, locale)}</td>
                      <td>{t.reference || '—'}</td>
                      <td>{t.by}</td>
                      <td className="wrap-col">{t.note || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              icon={ArrowLeftRight}
              title="No transfers found"
              text="Transfer records matching your filters will appear here."
            />
          ))}
        {d && <Pager info={d} setPage={(page) => set({ ...filters, page })} />}
      </div>
    </>
  );
}
export function Verification() {
  const { tx, locale } = useLang();
  const { can, pop, go, notify, refresh } = useApp();
  const [filters, set] = useState({ q: '', state: '', page: 1 });
  const [cancel, setCancel] = useState<VerificationRecord>();
  const action = useAction();
  const query = useData<Page<VerificationRecord> & { connected: boolean }>('verification', filters);
  const d = query.data;
  function submit(r: VerificationRecord) {
    action.run(async () => {
      const result = await api<{ state: string }>('progressCheck', { id: r.id });
      notify(locale === 'ur' ? `ادارے کا نتیجہ: ${tx(result.state)}` : `Provider status: ${result.state}.`);
      refresh();
    });
  }
  return (
    <div className="stack-lg">
      <Heading title="Identity verification" subtitle="Consent-based CNIC, face and thumb requests.">
        {can('checks') && (
          <button className="btn" onClick={() => go('reports', { kind: 'checks' })}>
            <FileBadge size={16} />
            {tx('View report')}{' '}
          </button>
        )}
        {can('identity', 'add') && (
          <button className="btn primary" onClick={() => pop({ kind: 'verify' })}>
            <Plus size={16} />
            {tx('New request')}{' '}
          </button>
        )}
      </Heading>
      {d && (
        <section className="provider card">
          <span className="tile-icon mint">
            <Fingerprint size={23} />
          </span>
          <div>
            <h3>
              {tx('NADRA verification gateway')}{' '}
              <Badge value={tx(d.connected ? 'Configured' : 'Not configured')} />
            </h3>
            <p>
              {tx(
                d.connected
                  ? 'Submit consented requests, complete any provider steps, then refresh the result.'
                  : 'Only local queuing is available. Live CNIC and biometric checks require an approved institutional gateway. No data is sent while disconnected.',
              )}
            </p>
          </div>
          {can('docs') && (
            <button className="text-btn" onClick={() => go('docs', { doc: 'TECHNICAL' })}>
              {tx('Setup guide')} <ArrowRight size={14} />
            </button>
          )}
        </section>
      )}
      <Alert text={action.error} />
      <section className="card">
        <div className="filters">
          <SearchField
            value={filters.q}
            change={(q) => set({ ...filters, q, page: 1 })}
            hint="Search voter name or CNIC"
          />
          <select
            aria-label={tx('Request status')}
            value={filters.state}
            onChange={(e) => set({ ...filters, state: e.target.value, page: 1 })}
          >
            <option value="">{tx('All statuses')}</option>
            {outcomes.map((s) => (
              <option key={s} value={s}>
                {tx(s)}
              </option>
            ))}
          </select>
          <IconButton label="Refresh queue" icon={RefreshCw} onClick={query.retry} />
        </div>
        <Wait query={query} />
        {d &&
          (d.rows.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tx('Voter')}</th>
                    <th>{tx('Method')}</th>
                    <th>{tx('Requested (PKT)')}</th>
                    <th>{tx('Status')}</th>
                    <th>{tx('Reference')}</th>
                    <th className="right">{tx('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((r) => {
                    const Icon = methodIcons[r.method];
                    return (
                      <tr key={r.id}>
                        <td>
                          <Person
                            name={r.name}
                            sub={refNo(r.number)}
                            action={can('voters') ? () => pop({ kind: 'view', id: r.voterId }) : undefined}
                          />
                        </td>
                        <td>
                          <span className="route">
                            <Icon size={16} />
                            {tx(methods[r.method])}
                          </span>
                        </td>
                        <td>
                          {fmtTime(r.createdAt, locale)}
                          <small className="cell-sub">
                            {tx('by')} {r.by}
                          </small>
                        </td>
                        <td>
                          <Badge value={r.state} />
                        </td>
                        <td className="wrap-col">{r.reference || '—'}</td>
                        <td>
                          <div className="row-actions">
                            {can('identity', 'update') && (r.state === 'Queued' || r.state === 'Pending') ? (
                              <>
                                {r.actionUrl && (
                                  <a
                                    className="btn small"
                                    href={r.actionUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                  >
                                    <ExternalLink size={14} />
                                    {tx('Provider')}{' '}
                                  </a>
                                )}
                                {d.connected && (
                                  <button
                                    className="btn small"
                                    disabled={action.busy}
                                    onClick={() => submit(r)}
                                  >
                                    {r.state === 'Queued' ? (
                                      <>
                                        <Send size={13} />
                                        {tx('Submit')}{' '}
                                      </>
                                    ) : (
                                      <>
                                        <RefreshCw size={13} />
                                        {tx('Check')}{' '}
                                      </>
                                    )}
                                  </button>
                                )}
                                <IconButton
                                  label="Cancel request"
                                  icon={Ban}
                                  danger
                                  onClick={() => setCancel(r)}
                                />
                              </>
                            ) : (
                              <span>—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              icon={Fingerprint}
              title="No verification requests"
              text="Queued requests and provider results will appear here."
            />
          ))}
        {d && <Pager info={d} setPage={(page) => set({ ...filters, page })} />}
      </section>
      {cancel && (
        <Confirm
          title="Cancel verification?"
          confirm="Cancel request"
          description={
            locale === 'ur'
              ? `${cancel.name} کی ${tx(methods[cancel.method])} کی درخواست مقامی طور پر بند کریں؟ اگر بھیج دی گئی ہے تو ادارے کے پاس بھی منسوخ کریں۔`
              : `Close the ${tx(methods[cancel.method])} request for ${cancel.name} locally. If it has been submitted, also stop it at the provider.`
          }
          close={() => setCancel(undefined)}
          onConfirm={async () => {
            await api('progressCheck', { id: cancel.id, cancel: true });
            notify('Request cancelled.');
            refresh();
          }}
        />
      )}
    </div>
  );
}
