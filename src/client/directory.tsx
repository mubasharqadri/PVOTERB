'use client';
import { useLang } from './language';
import { feedback } from '@/lib/locale';

import { useState } from 'react';
import {
  ArrowLeftRight,
  Download,
  Eye,
  FileCheck2,
  FileSpreadsheet,
  ListFilter,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  UploadCloud,
  UsersRound,
} from 'lucide-react';
import { type Page, type Profile, type VoterRow, maskCnic, statuses, refNo } from '@/lib/model';
import { api, download, readFile } from './api';
import {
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
  useDownload,
  useSeats,
  Wait,
  type Overlay,
} from './ui';
import { VoterEditor, VoterProfile } from './voter';

const clean = {
  q: '',
  seat: '',
  status: '',
  residence: '',
  special: '',
  archive: false,
  page: 1,
  start: '',
  end: '',
};
export function Directory() {
  const { tx, locale } = useLang();
  const { can, pop, refresh, notify, start } = useApp();
  const seats = useSeats();
  const [f, set] = useState({ ...clean, ...start });
  const [more, show] = useState(false);
  const [target, setTarget] = useState<VoterRow>();
  const file = useDownload();
  const data = useData<Page<VoterRow>>('voters', f);
  const d = data.data;
  const change = (p: Partial<typeof clean>) => set({ ...f, ...p, page: 1 });
  const active = !!(f.q || f.start || f.end || f.status || f.seat || f.special || f.residence);
  const advanced = !!(f.start || f.end || f.special || f.residence);
  return (
    <>
      <Heading title="Voters" subtitle="Find, register and maintain voter records.">
        {!f.archive && can('voters', 'export') && (
          <button className="btn" disabled={file.busy} onClick={() => file.get('exportList', f)}>
            <Download size={16} />
            {tx('Export Excel')}{' '}
          </button>
        )}
        {!f.archive && can('voters', 'export') && (
          <button
            className="btn"
            disabled={file.busy}
            onClick={() => file.get('exportList', { ...f, format: 'csv' })}
          >
            <Download size={16} />
            {tx('Export CSV')}
          </button>
        )}
        {can('voters', 'import') && (
          <button className="btn" onClick={() => pop({ kind: 'import' })}>
            <Upload size={16} />
            {tx('Import')}{' '}
          </button>
        )}
        {can('voters', 'add') && (
          <button className="btn primary" onClick={() => pop({ kind: 'form' })}>
            <Plus size={17} />
            {tx('Add voter')}{' '}
          </button>
        )}
      </Heading>
      <section className="card voter-directory">
        <div className="list-tabs">
          <button className={!f.archive ? 'active' : ''} onClick={() => set(clean)}>
            {tx('Voter list')}{' '}
          </button>
          {can('voters', 'delete') && (
            <button className={f.archive ? 'active' : ''} onClick={() => set({ ...clean, archive: true })}>
              {tx('Deleted')}{' '}
            </button>
          )}
          <span>
            {d
              ? locale === 'ur'
                ? `${d.total.toLocaleString()} ریکارڈ`
                : `${d.total.toLocaleString()} record${d.total === 1 ? '' : 's'}`
              : ''}
          </span>
        </div>
        <div className="filters">
          <SearchField
            value={f.q}
            change={(q) => change({ q })}
            hint="Search name, CNIC, mobile or voter no."
          />
          <select
            value={f.seat}
            aria-label={tx('Constituency')}
            onChange={(e) => change({ seat: e.target.value })}
          >
            <option value="">{tx('All constituencies')}</option>
            <SeatOptions items={seats.data} />
          </select>
          <select
            value={f.status}
            aria-label={tx('Voter status')}
            onChange={(e) => change({ status: e.target.value })}
          >
            <option value="">{tx('All statuses')}</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {tx(s)}
              </option>
            ))}
          </select>
          <button
            className={'btn' + (more || advanced ? ' tinted' : '')}
            aria-expanded={more}
            onClick={() => show(!more)}
          >
            <ListFilter size={16} />
            {tx('Filters')}
            {advanced ? ' •' : ''}
          </button>
          {active && (
            <button className="text-btn" onClick={() => set({ ...clean, archive: f.archive })}>
              {tx('Clear')}{' '}
            </button>
          )}
        </div>
        {more && (
          <div className="filters advanced with-dates">
            <Field label="Residence">
              <select value={f.residence} onChange={(e) => change({ residence: e.target.value })}>
                <option value="">{tx('Any location')}</option>
                <option value="Pakistan">{tx('Pakistan')}</option>
                <option value="Abroad">{tx('Abroad')}</option>
              </select>
            </Field>
            <Field label="Record type">
              <select value={f.special} onChange={(e) => change({ special: e.target.value })}>
                <option value="">{tx('All voters')}</option>
                <option value="Expiring">{tx('CNIC expiry alerts')}</option>
                <option value="Transferred">{tx('Transferred voters')}</option>
                <option value="Accessibility">{tx('Disability recorded')}</option>
              </select>
            </Field>
            <span className="date-label">{tx('Member since')}</span>
            <Dates start={f.start} end={f.end} change={change} />
          </div>
        )}
        {f.archive && (
          <p className="archive-note">
            {tx(
              'Deleted records are excluded from reports. Restore a record to edit it or make a new transfer.',
            )}{' '}
          </p>
        )}
        <Wait query={data} />
        {d &&
          (d.rows.length ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>{tx('Voter')}</th>
                    <th>{tx('CNIC')}</th>
                    <th>{tx('Constituency')}</th>
                    <th>{tx('Mobile')}</th>
                    <th>{tx('Location')}</th>
                    <th>{tx('Status')}</th>
                    <th className="right">{tx('Actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rows.map((v) => {
                    const view = () => pop({ kind: 'view', id: v.id });
                    return (
                      <tr key={v.id}>
                        <td>
                          <Person name={v.name} sub={refNo(v.number)} action={view} />
                        </td>
                        <td className="tabular">{maskCnic(v.cnic)}</td>
                        <td>
                          <span className="code">{v.seat}</span>
                        </td>
                        <td>{v.mobile || '—'}</td>
                        <td className="wrap-col">
                          {v.city || (v.country === 'Pakistan' ? tx('Pakistan') : v.country)}
                          {v.city && (
                            <small className="cell-sub">
                              {v.country === 'Pakistan' ? tx('Pakistan') : v.country}
                            </small>
                          )}
                        </td>
                        <td>
                          <Badge value={v.status} />
                        </td>
                        <td>
                          <div className="row-actions">
                            <IconButton label="View voter" icon={Eye} onClick={view} />
                            {!f.archive && can('voters', 'update') && (
                              <IconButton
                                label="Edit voter"
                                icon={Pencil}
                                onClick={() => pop({ kind: 'form', id: v.id })}
                              />
                            )}
                            {!f.archive && v.status !== 'Deceased' && can('transfers', 'add') && (
                              <IconButton
                                label="Transfer vote"
                                icon={ArrowLeftRight}
                                onClick={() => pop({ kind: 'transfer', voter: v })}
                              />
                            )}
                            {can('voters', 'delete') && (
                              <IconButton
                                label={f.archive ? 'Restore voter' : 'Delete voter'}
                                icon={f.archive ? RotateCcw : Trash2}
                                danger={!f.archive}
                                onClick={() => setTarget(v)}
                              />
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
              icon={f.archive ? Trash2 : UsersRound}
              title={
                active ? 'No matching voters' : f.archive ? 'No deleted voters' : 'Your voter list is empty'
              }
              text={
                active
                  ? 'Try changing the search term or clearing filters.'
                  : f.archive
                    ? 'Deleted registrations will appear here.'
                    : 'Registered voters will appear here.'
              }
            >
              {active ? (
                <button className="text-btn" onClick={() => set({ ...clean, archive: f.archive })}>
                  {tx('Clear filters')}{' '}
                </button>
              ) : !f.archive && can('voters', 'add') ? (
                <button className="btn" onClick={() => pop({ kind: 'form' })}>
                  <Plus size={16} />
                  {tx('Add first voter')}{' '}
                </button>
              ) : null}
            </Empty>
          ))}
        {d && <Pager info={d} setPage={(page) => set({ ...f, page })} />}
      </section>
      {target && (
        <Confirm
          title={f.archive ? 'Restore voter?' : 'Delete voter?'}
          description={
            locale === 'ur'
              ? `${target.name} (${refNo(target.number)}) ${f.archive ? 'ووٹر فہرست میں واپس آ جائے گا۔' : 'حذف شدہ فہرست میں منتقل ہو گا۔ کھلی درخواستیں مقامی طور پر منسوخ ہو جائیں گی۔ ووٹر کو دوبارہ بحال کیا جا سکتا ہے۔'}`
              : `${target.name} (${refNo(target.number)}) ${f.archive ? 'will return to the voter list.' : 'will be moved to Deleted. Open verification requests will be cancelled locally. You can restore this voter later.'}`
          }
          confirm={f.archive ? 'Restore' : 'Delete voter'}
          positive={f.archive}
          close={() => setTarget(undefined)}
          onConfirm={async () => {
            await api('deleteVoter', { id: target.id, version: target.version, restore: f.archive });
            if (d?.rows.length === 1 && f.page > 1) set({ ...f, page: f.page - 1 });
            refresh();
            notify(f.archive ? 'Voter restored.' : 'Voter moved to Deleted.');
          }}
        />
      )}
    </>
  );
}
type CheckFile = { count: number; issues: string[]; errors: number; commit: boolean; preview: string[] };
function ImportDialog() {
  const { tx, locale } = useLang();
  const { pop, notify, refresh, go } = useApp();
  const close = () => pop(null);
  const [file, setFile] = useState(''),
    [name, setName] = useState(''),
    [check, setCheck] = useState<CheckFile>();
  const action = useAction();
  function choose(upload?: File) {
    if (!upload || action.busy) return;
    setCheck(undefined);
    setFile('');
    setName(upload.name);
    action.run(async () => {
      if (!upload.name.toLowerCase().endsWith('.xlsx')) throw new Error('Choose an Excel .xlsx workbook.');
      const bytes = (await readFile(upload)).split(',')[1];
      setFile(bytes);
      setCheck(await api<CheckFile>('import', { file: bytes }));
    });
  }
  return (
    <Modal
      title="Import voter list"
      sub="Add new records from an Excel workbook."
      close={action.busy ? undefined : close}
      onSubmit={(e) => {
        e.preventDefault();
        if (!file || !check || check.errors) return;
        action.run(async () => {
          const result = await api<CheckFile>('import', { file, commit: true });
          setCheck(result);
          if (result.commit) {
            refresh();
            go('voters');
            notify(
              locale === 'ur' ? `${result.count} ووٹر درآمد ہو گئے۔` : `${result.count} voters imported.`,
            );
          }
        });
      }}
      footer={
        <>
          <Cancel onClick={close} />
          {check && !check.errors ? (
            <Submit
              label={
                locale === 'ur'
                  ? `${check.count} ووٹر درآمد کریں`
                  : `Import ${check.count} voter${check.count === 1 ? '' : 's'}`
              }
              busy={action.busy}
              icon={FileSpreadsheet}
            />
          ) : (
            <button type="button" className="btn primary" disabled>
              {tx('Import voters')}{' '}
            </button>
          )}
        </>
      }
    >
      <div className="stack">
        <div className="template-row">
          <div>
            <b>{tx('Start with the template')}</b>
            <p>
              {tx(
                'Full name, CNIC, date of birth, constituency code and member since are required. Use YYYY-MM-DD for dates.',
              )}{' '}
            </p>
          </div>
          <button
            type="button"
            className="btn small"
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await download('template', { locale });
              })
            }
          >
            <Download size={14} />
            {tx('Template')}{' '}
          </button>
        </div>
        <label
          className="dropzone"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            choose(e.dataTransfer.files[0]);
          }}
        >
          <input
            type="file"
            accept=".xlsx"
            disabled={action.busy}
            onChange={(e) => {
              choose(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {name ? <FileCheck2 size={28} /> : <UploadCloud size={28} />}
          <b>{name || tx('Choose or drop an Excel file')}</b>
          <span>{tx('.xlsx · Up to 3 MB and 1,000 voters')}</span>
        </label>
        {action.busy && <p className="soft-note">{tx('Processing workbook…')}</p>}
        <Alert text={action.error} />
        {check &&
          (check.errors ? (
            <div className="file-errors">
              <b>
                {check.errors} {tx('problems. No rows imported.')}
              </b>
              <ol>
                {check.issues.map((s, i) => (
                  <li key={i}>{feedback(locale, s)}</li>
                ))}
              </ol>
            </div>
          ) : (
            <div className="file-success">
              <strong>
                {check.count} {tx('ready for import')}
              </strong>
              <p>
                {check.preview.join(' · ')}
                {check.count > 4 ? ' …' : ''}
              </p>
            </div>
          ))}
        <p className="soft-note">
          {tx(
            'Existing CNICs are never overwritten. If any row fails validation, correct the file and select it again.',
          )}{' '}
        </p>
      </div>
    </Modal>
  );
}
export function RegisterOverlay({ overlay }: { overlay: NonNullable<Overlay> }) {
  const { pop } = useApp();
  const key = 'id' in overlay ? overlay.id : undefined;
  const query = useData<Profile>('profile', { id: key }, !!key);
  if (overlay.kind === 'import') return <ImportDialog />;
  if (key && !query.data)
    return (
      <Modal title="Voter record" close={() => pop(null)}>
        <Wait query={query} />
      </Modal>
    );
  if (overlay.kind === 'view' && query.data) return <VoterProfile key={key} profile={query.data} />;
  return <VoterEditor existing={query.data?.voter} />;
}
