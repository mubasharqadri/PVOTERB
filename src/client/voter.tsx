'use client';
import { useLang } from './language';
import { timeLabel } from '@/lib/locale';

import Image from 'next/image';
import { useState, type SubmitEvent } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Camera,
  ChevronRight,
  Fingerprint,
  Pencil,
  Plus,
  Save,
  Trash2,
  UserRound,
  UsersRound,
} from 'lucide-react';
import {
  type Family,
  type Profile,
  type Voter,
  type VoterDraft,
  ageOn,
  blankFamily,
  emptyVoter,
  fmtCnic,
  fmtDate,
  fmtTime,
  genders,
  methods,
  refNo,
  statuses,
  today,
} from '@/lib/model';
import { api, readFile } from './api';
import {
  Alert,
  Badge,
  Cancel,
  Empty,
  Field,
  IconButton,
  Modal,
  SeatOptions,
  Submit,
  useAction,
  useApp,
  useSeats,
} from './ui';
import { ProfileReport } from './report-panel';
import { SeatEditor } from './operations';

const tabs = ['Registration', 'Personal details', 'Addresses', 'Family'];
function Portrait({ src }: { src: string }) {
  const { tx } = useLang();
  return (
    <div className="portrait">
      {src ? (
        <Image src={src} alt={tx('Voter photograph')} unoptimized width={84} height={84} />
      ) : (
        <UserRound size={30} />
      )}
    </div>
  );
}
function VoterTabs({
  names,
  tab,
  select,
}: {
  names: string[];
  tab: string;
  select: (value: string) => void;
}) {
  const { tx } = useLang();
  return (
    <div className="voter-tabs">
      {names.map((t) => (
        <button
          type="button"
          key={t}
          aria-pressed={tab === t}
          onClick={(e) => {
            select(t);
            e.currentTarget.closest('.modal-content')?.scrollTo(0, 0);
          }}
        >
          {tx(t)}
        </button>
      ))}
    </div>
  );
}
export function VoterEditor({ existing }: { existing?: Voter }) {
  const { tx, locale } = useLang();
  const { pop, refresh, can, notify } = useApp();
  const action = useAction();
  const seats = useSeats();
  const close = () => pop(null);
  const [v, setV] = useState<VoterDraft>(
    existing ? { ...existing, cnic: fmtCnic(existing.cnic) } : { ...emptyVoter, memberSince: today() },
  );
  const [tab, setTab] = useState(tabs[0]),
    [addSeat, setAdd] = useState(false),
    [same, setSame] = useState(!!v.permanentAddress && v.permanentAddress === v.currentAddress);
  const patch = (p: Partial<VoterDraft>) => setV((prev) => ({ ...prev, ...p }));
  const currentAge = ageOn(v.dob, v.deathDate || today());
  function updateMember(i: number, p: Partial<Family>) {
    patch({ family: v.family.map((f, n) => (i === n ? { ...f, ...p } : f)) });
  }
  function textField(
    key: keyof VoterDraft,
    label: string,
    placeholder = '',
    required = false,
    maxLength = 120,
  ) {
    return (
      <Field label={label} required={required}>
        <input
          name={key}
          value={String(v[key])}
          onChange={(e) => patch({ [key]: e.target.value })}
          required={required}
          maxLength={maxLength}
          placeholder={tx(placeholder)}
          dir={['mobile', 'ntn'].includes(key) ? 'ltr' : 'auto'}
        />
      </Field>
    );
  }
  function dateField(
    key: 'dob' | 'issueDate' | 'expiryDate' | 'memberSince' | 'deathDate',
    label: string,
    required = false,
  ) {
    return (
      <Field label={label} required={required}>
        <input
          type="date"
          name={key}
          value={v[key]}
          required={required}
          onChange={(e) => patch({ [key]: e.target.value })}
          disabled={key === 'expiryDate' && v.lifetime}
          min="1900-01-01"
          max={key === 'expiryDate' ? undefined : today()}
        />
      </Field>
    );
  }
  function save(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    action.setError('');
    if (
      !v.name.trim() ||
      !v.dob ||
      !v.memberSince ||
      !v.constituencyId ||
      v.cnic.replace(/\D/g, '').length !== 13 ||
      (v.status === 'Deceased' && !v.deathDate)
    ) {
      setTab(tabs[0]);
      action.setError('Complete the required registration fields, including a 13-digit CNIC.');
      return;
    }
    if (!v.country.trim() || (v.country !== 'Pakistan' && !v.city.trim())) {
      setTab(tabs[2]);
      action.setError('Enter the current country and city for an overseas voter.');
      return;
    }
    if (
      v.family.some(
        (m) => !m.name.trim() || !m.relation.trim() || (m.cnic && m.cnic.replace(/\D/g, '').length !== 13),
      )
    ) {
      setTab(tabs[3]);
      action.setError(
        'Provide a name, relationship and, if entered, a 13-digit CNIC for each family member.',
      );
      return;
    }
    action.run(async () => {
      const result = await api<{ id: string; number: number }>('saveVoter', {
        id: existing?.id,
        version: existing?.version,
        voter: { ...v, currentAddress: same ? v.permanentAddress : v.currentAddress },
      });
      refresh();
      notify(
        locale === 'ur'
          ? `${refNo(result.number)} ${existing ? 'تبدیل' : 'درج'} ہو گیا۔`
          : `${refNo(result.number)} ${existing ? 'updated' : 'registered'} successfully.`,
      );
      pop({ kind: 'view', id: result.id });
    });
  }
  return (
    <>
      <Modal
        title={existing ? 'Edit voter' : 'Add voter'}
        sub={
          existing
            ? `${refNo(existing.number)} · ${existing.name}`
            : 'Complete registration first. Additional sections can be filled in at any time.'
        }
        size="lg"
        close={close}
        onSubmit={save}
        footer={
          <>
            <div className="footer-status">
              <Alert text={action.error} />
            </div>
            <Cancel onClick={close} />
            {tab !== tabs[3] && (
              <button type="button" className="btn" onClick={() => setTab(tabs[tabs.indexOf(tab) + 1])}>
                {tx('Next')} <ChevronRight size={14} />
              </button>
            )}
            <Submit label={existing ? 'Save changes' : 'Save voter'} busy={action.busy} icon={Save} />
          </>
        }
      >
        <VoterTabs names={tabs} tab={tab} select={setTab} />
        <div className="voter-editor">
          {tab === tabs[0] && (
            <div className="stack">
              <div className="photo-row">
                <Portrait src={v.photo} />
                <div>
                  <div className="actions">
                    <label className="btn small upload-photo">
                      <Camera size={15} />
                      {tx(v.photo ? 'Replace photo' : 'Upload photo')}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (file)
                            action.run(async () => {
                              if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type))
                                throw new Error('Select a JPEG, PNG or WebP.');
                              patch({ photo: await readFile(file) });
                            });
                        }}
                      />
                    </label>
                    {v.photo && (
                      <button
                        type="button"
                        className="text-btn red-text"
                        onClick={() => patch({ photo: '' })}
                      >
                        {tx('Remove')}{' '}
                      </button>
                    )}
                  </div>
                  <small>{tx('JPEG, PNG or WebP · up to 3 MB')}</small>
                </div>
              </div>
              <div className="form-grid three">
                {textField('name', 'Full name', 'As shown on CNIC', true)}
                <Field label="CNIC" required>
                  <input
                    name="cnic"
                    inputMode="numeric"
                    autoComplete="off"
                    required
                    placeholder="00000-0000000-0"
                    minLength={15}
                    value={v.cnic}
                    onChange={(e) => patch({ cnic: fmtCnic(e.target.value) })}
                  />
                </Field>
                {dateField(
                  'dob',
                  `${tx('Date of birth')}${currentAge !== null && currentAge >= 0 ? ` · ${currentAge} ${tx('yrs')}` : ''}`,
                  true,
                )}
                <Field label="Gender">
                  <select
                    value={v.gender}
                    onChange={(e) => patch({ gender: e.target.value as VoterDraft['gender'] })}
                  >
                    {genders.map((g) => (
                      <option key={g} value={g}>
                        {tx(g)}
                      </option>
                    ))}
                  </select>
                </Field>
                {textField('fatherName', 'Father / spouse name')}
                {textField('mobile', 'Mobile number', '03XX XXXXXXX', false, 25)}
                <Field label="Constituency" required>
                  <select
                    name="constituency"
                    disabled={!!existing}
                    value={v.constituencyId}
                    required
                    onChange={(e) => patch({ constituencyId: e.target.value })}
                  >
                    <option value="">{tx('Select constituency')}</option>
                    <SeatOptions items={seats.data} />
                  </select>
                </Field>
                {dateField('memberSince', 'Member since', true)}
                <Field label="Status" required>
                  <select
                    value={v.status}
                    onChange={(e) =>
                      patch({
                        status: e.target.value as VoterDraft['status'],
                        deathDate: e.target.value === 'Deceased' ? v.deathDate : '',
                      })
                    }
                  >
                    {statuses.map((s) => (
                      <option key={s} value={s}>
                        {tx(s)}
                      </option>
                    ))}
                  </select>
                </Field>
                {v.status === 'Deceased' && dateField('deathDate', 'Date of death', true)}
              </div>
              <Alert text={seats.error} />
              {existing ? (
                <p className="soft-note">
                  {tx(
                    'Use Vote transfers to change constituency. Identity changes invalidate previous verification results.',
                  )}{' '}
                </p>
              ) : (
                can('seats', 'add') && (
                  <button type="button" className="text-btn" onClick={() => setAdd(true)}>
                    <Plus size={15} />
                    {tx('Add a constituency')}{' '}
                  </button>
                )
              )}
            </div>
          )}
          {tab === tabs[1] && (
            <div className="form-grid three">
              {dateField('issueDate', 'CNIC issue date')}
              {dateField('expiryDate', 'CNIC expiry date')}
              <label className="check-row bottom">
                <input
                  type="checkbox"
                  checked={v.lifetime}
                  onChange={(e) =>
                    patch({ lifetime: e.target.checked, expiryDate: e.target.checked ? '' : v.expiryDate })
                  }
                />
                {tx('Lifetime CNIC')}{' '}
              </label>
              {textField('ntn', 'NTN', 'National tax number', false, 30)}
              {textField('education', 'Education', 'Highest qualification', false, 100)}
              {textField('occupation', 'Occupation', '', false, 100)}
              {textField('business', 'Business name', '', false, 150)}
              <label className="field span-two">
                <span>{tx('Disability / معذوری')}</span>
                <input
                  placeholder={tx('Disability or assistance needs, if declared')}
                  value={v.disability}
                  onChange={(e) => patch({ disability: e.target.value })}
                  maxLength={200}
                />
              </label>
              <Field label="Internal notes" full>
                <textarea
                  value={v.notes}
                  maxLength={1000}
                  onChange={(e) => patch({ notes: e.target.value })}
                  rows={4}
                  placeholder={tx('Optional registration notes')}
                />
              </Field>
            </div>
          )}
          {tab === tabs[2] && (
            <div className="form-grid">
              {textField('house', 'House #', '', false, 40)}
              {textField('street', 'Street #', '', false, 80)}
              <Field label="Permanent address" full>
                <textarea
                  value={v.permanentAddress}
                  onChange={(e) => patch({ permanentAddress: e.target.value })}
                  maxLength={400}
                  rows={2}
                />
              </Field>
              <label className="check-row full">
                <input type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} />
                {tx('Current address is the same as permanent address')}{' '}
              </label>
              {!same && (
                <Field label="Current address" full>
                  <textarea
                    value={v.currentAddress}
                    onChange={(e) => patch({ currentAddress: e.target.value })}
                    maxLength={400}
                    rows={2}
                  />
                </Field>
              )}
              <div className="form-grid full three">
                <Field label="Currently living">
                  <select
                    value={v.country === 'Pakistan' ? 'Pakistan' : 'Abroad'}
                    onChange={(e) => patch({ country: e.target.value === 'Pakistan' ? 'Pakistan' : '' })}
                  >
                    <option value="Pakistan">{tx('In Pakistan')}</option>
                    <option value="Abroad">{tx('Abroad')}</option>
                  </select>
                </Field>
                {v.country !== 'Pakistan' && textField('country', 'Country abroad', 'Country name', true, 80)}
                {textField('city', 'Current city', 'City name', v.country !== 'Pakistan', 100)}
              </div>
            </div>
          )}
          {tab === tabs[3] && (
            <div className="stack">
              <div className="inline-head">
                <div>
                  <h3>
                    {tx('Family members')} ({v.family.length})
                  </h3>
                  <p>
                    {v.family.filter((m) => m.voter).length}{' '}
                    {locale === 'ur' ? 'ووٹر اراکین' : 'marked as voter members'}
                  </p>
                </div>
                <button
                  className="btn small"
                  type="button"
                  onClick={() => patch({ family: [...v.family, { ...blankFamily }] })}
                  disabled={v.family.length >= 50}
                >
                  <Plus size={15} />
                  {tx('Add member')}{' '}
                </button>
              </div>
              {v.family.map((m, i) => (
                <div className="member-row" key={i}>
                  <Field label="Full name" required>
                    <input
                      value={m.name}
                      maxLength={120}
                      required
                      onChange={(e) => updateMember(i, { name: e.target.value })}
                    />
                  </Field>
                  <Field label="Relationship" required>
                    <input
                      value={m.relation}
                      maxLength={50}
                      required
                      onChange={(e) => updateMember(i, { relation: e.target.value })}
                      placeholder={tx('e.g. Sister')}
                    />
                  </Field>
                  <Field label="Family CNIC">
                    <input
                      inputMode="numeric"
                      value={fmtCnic(m.cnic)}
                      onChange={(e) => updateMember(i, { cnic: fmtCnic(e.target.value) })}
                      placeholder={tx('Optional')}
                    />
                  </Field>
                  <label className="check-row">
                    <input
                      type="checkbox"
                      checked={m.voter}
                      onChange={(e) => updateMember(i, { voter: e.target.checked })}
                    />
                    {tx('Voter')}{' '}
                  </label>
                  <IconButton
                    icon={Trash2}
                    label="Remove family member"
                    danger
                    onClick={() => patch({ family: v.family.filter((_, n) => n !== i) })}
                  />
                </div>
              ))}
              {!v.family.length && (
                <Empty
                  icon={UsersRound}
                  title="No family members"
                  text="Add household members and mark anyone who is a voter. Matching CNICs link to existing profiles."
                />
              )}
            </div>
          )}
        </div>
      </Modal>
      {addSeat && (
        <SeatEditor
          close={() => setAdd(false)}
          saved={(key) => {
            seats.retry();
            patch({ constituencyId: key });
          }}
        />
      )}
    </>
  );
}
export function VoterProfile({ profile }: { profile: Profile }) {
  const { tx, locale } = useLang();
  const { voter: v, checks, moves, links } = profile;
  const { pop, can } = useApp();
  const [tab, setTab] = useState('Details');
  const live = !v.deletedAt && v.status !== 'Deceased';
  const values = [
    ['CNIC', fmtCnic(v.cnic)],
    ['Issue date', fmtDate(v.issueDate, locale)],
    ['Expiry date', v.lifetime ? tx('Lifetime') : fmtDate(v.expiryDate, locale)],
    ['Date of birth', fmtDate(v.dob, locale)],
    ['Age', `${ageOn(v.dob, v.deathDate || today())} ${tx('years')}`],
    ['Gender', tx(v.gender)],
    ['Father / spouse', v.fatherName],
    ['Member since', fmtDate(v.memberSince, locale)],
    ['Mobile number', v.mobile],
    ['NTN', v.ntn],
    ['Occupation', v.occupation],
    ['Business name', v.business],
    ['Education', v.education],
    ['Disability / معذوری', v.disability],
    ...(v.deathDate ? [['Date of death', fmtDate(v.deathDate, locale)]] : []),
  ];
  const address = [
    ['House #', v.house],
    ['Street #', v.street],
    ['Living', tx(v.country === 'Pakistan' ? 'In Pakistan' : 'Abroad')],
    ['Country', v.country === 'Pakistan' ? tx('Pakistan') : v.country],
    ['Current city', v.city],
    ['Permanent address', v.permanentAddress],
    ['Current address', v.currentAddress],
  ];
  const names = [
    'Details',
    'Address',
    'Family',
    ...(can('transfers') ? ['Transfers'] : []),
    ...(can('identity') ? ['Verification'] : []),
    ...(!v.deletedAt ? ['Report'] : []),
  ];
  return (
    <Modal
      size="lg"
      title={v.deletedAt ? 'Deleted voter' : 'Voter profile'}
      sub={`${refNo(v.number)} · ${tx('Updated')} ${fmtTime(v.updatedAt, locale)} ${timeLabel(locale)}`}
      close={() => pop(null)}
      footer={
        <>
          {!v.deletedAt && tab !== 'Report' && (
            <button type="button" className="btn" onClick={() => setTab('Report')}>
              {tx('View report')}
            </button>
          )}
          <div className="grow-space" />
          <Cancel label="Close" onClick={() => pop(null)} />
          {!v.deletedAt && can('voters', 'update') && (
            <button className="btn primary" onClick={() => pop({ kind: 'form', id: v.id })}>
              <Pencil size={15} />
              {tx('Edit voter')}{' '}
            </button>
          )}
        </>
      }
    >
      <div className="profile-summary">
        <Portrait src={v.photo} />
        <div className="profile-title">
          <h2 dir="auto">{v.name}</h2>
          <div className="actions">
            <span className="code">{v.seat}</span>
            <Badge value={v.status} />
          </div>
        </div>
        <div className="actions">
          {live && can('transfers', 'add') && (
            <button className="btn small" onClick={() => pop({ kind: 'transfer', voter: v })}>
              <ArrowLeftRight size={15} />
              {tx('Transfer vote')}{' '}
            </button>
          )}
          {live && can('identity', 'add') && (
            <button className="btn small" onClick={() => pop({ kind: 'verify', voter: v })}>
              <Fingerprint size={16} />
              {tx('Verify identity')}{' '}
            </button>
          )}
        </div>
      </div>

      <VoterTabs names={names} tab={tab} select={setTab} />
      <div className="profile-details">
        {tab === 'Report' && <ProfileReport id={v.id} />}
        {(tab === 'Details' || tab === 'Address') && (
          <dl className="info-grid">
            {(tab === 'Details' ? values : address).map(([title, value]) => (
              <div key={title}>
                <dt>{tx(title)}</dt>
                <dd dir="auto">{value || '—'}</dd>
              </div>
            ))}
            {tab === 'Details' && v.notes && (
              <div className="full">
                <dt>{tx('Notes')}</dt>
                <dd>{v.notes}</dd>
              </div>
            )}
          </dl>
        )}
        {tab === 'Family' &&
          (v.family.length ? (
            <>
              <h3 className="family-count">
                {v.family.length} {locale === 'ur' ? 'خاندانی افراد' : 'family members'} ·{' '}
                {v.family.filter((f) => f.voter).length} {locale === 'ur' ? 'ووٹر اراکین' : 'voter members'}
              </h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>{tx('Name')}</th>
                      <th>{tx('Relation')}</th>
                      <th>{tx('CNIC')}</th>
                      <th>{tx('Voter member')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {v.family.map((m, i) => (
                      <tr key={i}>
                        <td>
                          {links[m.cnic] ? (
                            <button
                              className="text-btn"
                              onClick={() => pop({ kind: 'view', id: links[m.cnic] })}
                            >
                              {m.name}
                              <ArrowRight size={14} />
                            </button>
                          ) : (
                            m.name
                          )}
                        </td>
                        <td>{m.relation}</td>
                        <td>{fmtCnic(m.cnic) || '—'}</td>
                        <td>
                          <Badge value={m.voter ? 'Yes' : 'No'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <Empty
              icon={UsersRound}
              title="No family members"
              text="Edit the voter to add a family member."
            />
          ))}
        {tab === 'Transfers' &&
          (moves.length ? (
            moves.map((m) => (
              <div className="history-line" key={m.id}>
                <ArrowLeftRight size={17} />
                <div>
                  <strong>
                    {m.from} → {m.to}
                  </strong>
                  <p>
                    {fmtDate(m.date, locale)} · {m.by} {m.reference && `· ${m.reference}`}
                  </p>
                  {m.note && <p>{m.note}</p>}
                </div>
              </div>
            ))
          ) : (
            <Empty
              icon={ArrowLeftRight}
              title="No transfer history"
              text="This registration has not been moved."
            />
          ))}
        {tab === 'Verification' &&
          (checks.length ? (
            checks.map((c) => (
              <div className="history-line" key={c.id}>
                <Fingerprint size={18} />
                <div>
                  <strong>{tx(methods[c.method])}</strong>
                  <p>
                    {fmtTime(c.createdAt, locale)} {timeLabel(locale)} · {c.by}{' '}
                    {c.reference && `· ${c.reference}`}
                  </p>
                </div>
                <Badge value={c.state} />
              </div>
            ))
          ) : (
            <Empty
              icon={Fingerprint}
              title="No verification requests"
              text="Results will appear here after a consented request."
            />
          ))}
      </div>
    </Modal>
  );
}
