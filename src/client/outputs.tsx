'use client';
import { useState } from 'react';
import {
  Accessibility,
  ArrowLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  CalendarClock,
  ChartColumn,
  ChevronRight,
  CircleUserRound,
  Download,
  FileText,
  Fingerprint,
  Globe,
  History,
  ListChecks,
  MapPinned,
  RotateCw,
  SearchCheck,
  Server,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import {
  documents,
  fmtTime,
  reportKeys,
  reports,
  statuses,
  today,
  type DocKey,
  type ReportKey,
  type Audit,
  type Page,
} from '@/lib/model';
import { auditDetail, auditText, direction, translate } from '@/lib/locale';
import { saveFile } from './api';
import {
  Dates,
  Empty,
  Field,
  Heading,
  IconButton,
  Pager,
  SearchField,
  SeatOptions,
  useApp,
  useData,
  useSeats,
  Wait,
} from './ui';
import { LanguageSwitch, useLang } from './language';
import { ReportTools, ReportView } from './report-panel';

const icons: Record<ReportKey, LucideIcon> = {
  register: ListChecks,
  summary: MapPinned,
  movements: ArrowLeftRight,
  expiry: CalendarClock,
  overseas: Globe,
  deceased: CircleUserRound,
  families: UsersRound,
  accessibility: Accessibility,
  checks: Fingerprint,
  demographics: ChartColumn,
};
export function Reports() {
  const { start, can } = useApp();
  const { tx } = useLang();
  const [q, setQ] = useState('');
  const [current, setCurrent] = useState<ReportKey | undefined>(() =>
    reportKeys.find((k) => can(k) && k === start.kind),
  );
  const available = reportKeys.filter((k) => can(k));
  if (current)
    return (
      <ReportScreen
        key={current}
        kind={current}
        back={() => setCurrent(undefined)}
        select={setCurrent}
        choices={available}
      />
    );
  const visible = available.filter((k) =>
    [reports[k].title, reports[k].description].some((s) =>
      [s, translate('ur', s)].some((label) => label.toLowerCase().includes(q.trim().toLowerCase())),
    ),
  );
  return (
    <>
      <Heading title="Reports" subtitle="View reports in English or Urdu and export PDF, CSV or Excel files.">
        <SearchField value={q} change={setQ} hint="Find a report" />
      </Heading>
      <div className="report-grid">
        {visible.map((k) => {
          const Icon = icons[k];
          return (
            <button className="card report-tile" onClick={() => setCurrent(k)} key={k}>
              <span className="tile-icon mint">
                <Icon size={21} />
              </span>
              <ArrowUpRight size={17} />
              <h3>{tx(reports[k].title)}</h3>
              <p>{tx(reports[k].description)}</p>
            </button>
          );
        })}
      </div>
      {!visible.length && (
        <Empty title="No matching reports" text="Try a different search." icon={SearchCheck} />
      )}
    </>
  );
}
type Period = { start: string; end: string };
function DateRange({
  value,
  change,
  title,
}: {
  value: Period;
  change: (p: Partial<Period>) => void;
  title: string;
}) {
  const { tx } = useLang();
  const now = today();
  const ranges = [
    { name: 'All dates', start: '', end: '' },
    { name: 'Today', start: now, end: now },
    {
      name: 'Last 30 days',
      start: new Date(Date.parse(now) - 29 * 86400000).toISOString().slice(0, 10),
      end: now,
    },
    { name: 'This month', start: now.slice(0, 7) + '01', end: now },
  ];
  const selected = ranges.find((r) => r.start === value.start && r.end === value.end)?.name || '';
  return (
    <>
      <Field label={title}>
        <select
          value={selected}
          onChange={(e) => {
            const range = ranges.find((r) => r.name === e.target.value);
            if (range) change({ start: range.start, end: range.end });
          }}
        >
          <option disabled value="">
            {tx('Date range')}
          </option>
          {ranges.map((r) => (
            <option key={r.name} value={r.name}>
              {tx(r.name)}
            </option>
          ))}
        </select>
      </Field>
      <Dates start={value.start} end={value.end} change={change} />
    </>
  );
}
function ReportScreen({
  kind,
  back,
  select,
  choices,
}: {
  kind: ReportKey;
  back: () => void;
  select: (k: ReportKey) => void;
  choices: ReportKey[];
}) {
  const { tx } = useLang();
  const [orientation, setOrientation] = useState('portrait');
  const [nonce, refresh] = useState(0);
  const seats = useSeats();
  const init = { seat: '', start: '', end: '', status: '' };
  const [f, setF] = useState(init);
  const update = (patch: Partial<typeof init>) => setF({ ...f, ...patch });
  const dateLabel =
    kind === 'movements'
      ? 'Transfer date'
      : kind === 'deceased'
        ? 'Death date'
        : kind === 'checks'
          ? 'Request date'
          : 'Member since';
  return (
    <div className="stack-lg">
      <div className="inline-head report-head">
        <button className="text-btn" onClick={back}>
          <ArrowLeft size={15} />
          {tx('All reports')}
        </button>
        <select
          aria-label={tx('Choose report')}
          value={kind}
          onChange={(e) => select(e.target.value as ReportKey)}
        >
          {choices.map((k) => (
            <option key={k} value={k}>
              {tx(reports[k].title)}
            </option>
          ))}
        </select>
      </div>
      <Heading title={reports[kind].title} subtitle={reports[kind].description} />
      <section className="card">
        <div className="filters with-dates">
          <Field label="Constituency">
            <select value={f.seat} onChange={(e) => update({ seat: e.target.value })}>
              <option value="">{tx('All constituencies')}</option>
              <SeatOptions items={seats.data} />
            </select>
          </Field>
          {kind === 'register' && (
            <Field label="Status">
              <select value={f.status} onChange={(e) => update({ status: e.target.value })}>
                <option value="">{tx('All statuses')}</option>
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {tx(s)}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <DateRange value={f} change={update} title={dateLabel} />
          <button className="btn" onClick={() => setF(init)}>
            {tx('Reset')}
          </button>
          <IconButton icon={RotateCw} label="Refresh report" onClick={() => refresh((n) => n + 1)} />
        </div>
        <ReportTools kind={kind} params={f} orientation={orientation} setOrientation={setOrientation} />
        <ReportView key={nonce} kind={kind} params={f} orientation={orientation} />
      </section>
      <p className="soft-note">
        {tx(
          'Printing uses a freshly generated PDF, not the screen. Printed page counts adjust for A4 orientation and text wrapping.',
        )}
      </p>
    </div>
  );
}
export function AuditTrail() {
  const { tx, reportLang: l } = useLang();
  const t = (s: string) => translate(l, s);
  const initial = { q: '', start: '', end: '', page: 1 };
  const [f, set] = useState(initial);
  const [orientation, setOrientation] = useState('landscape');
  const update = (p: Partial<typeof initial>) => set({ ...f, ...p, page: 1 });
  const query = useData<Page<Audit>>('audit', f);
  const d = query.data;
  return (
    <>
      <Heading
        title="Audit trail"
        subtitle="Read-only history of access, changes, exports and security events."
      />
      <section className="card">
        <div className="filters with-dates">
          <SearchField
            value={f.q}
            change={(q) => update({ q })}
            hint="Search user, area, event or voter no."
          />
          <DateRange title="Event date" value={f} change={update} />
          <button className="btn" onClick={() => set(initial)}>
            {tx('Reset')}
          </button>
          <IconButton label="Refresh activity" icon={RotateCw} onClick={query.retry} />
        </div>
        <ReportTools kind="audit" params={f} orientation={orientation} setOrientation={setOrientation} />
        <Wait query={query} />
        <div className="report-preview" dir={direction(l)} lang={l}>
          {d &&
            (d.rows.length ? (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {['Time (PKT)', 'User', 'Area', 'Event', 'Details'].map((h) => (
                        <th key={h}>{t(h)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {d.rows.map((i) => (
                      <tr key={i.id}>
                        <td>{fmtTime(i.createdAt, l)}</td>
                        <td className="wrap-col">
                          <bdi>{i.actorId === null ? auditDetail(l, i.actor) : i.actor}</bdi>
                        </td>
                        <td>
                          <span className="code">{auditText(l, i.area)}</span>
                        </td>
                        <td>
                          <strong>{auditText(l, i.event)}</strong>
                        </td>
                        <td className="wrap-col">{auditDetail(l, i.detail) || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <Empty icon={History} title={t('No events found')} />
            ))}
          {d && <Pager language={l} setPage={(page) => set({ ...f, page })} info={d} />}
        </div>
      </section>
    </>
  );
}
const docIcons: Record<DocKey, LucideIcon> = {
  'USER-GUIDE': BookOpen,
  TECHNICAL: FileText,
  INSTALLATION: Server,
  UPDATE: History,
};
function Markdown({ content }: { content: string }) {
  return (
    <article className="doc-text">
      {content.split('```').map((block, i) => {
        if (i % 2)
          return (
            <pre key={i} dir="ltr">
              <code>{block.replace(/^[^\n]*\n/, '').trimEnd()}</code>
            </pre>
          );
        return (
          <div key={i}>
            {block.split('\n').map((s, n) => {
              const line = s.trim();
              if (!line) return null;
              if (line.startsWith('# ')) return <h2 key={n}>{line.slice(2)}</h2>;
              if (line.startsWith('## ')) return <h3 key={n}>{line.slice(3)}</h3>;
              if (line.startsWith('### ')) return <h4 key={n}>{line.slice(4)}</h4>;
              return (
                <p key={n}>
                  {line
                    .replace(/^- /, '• ')
                    .split('`')
                    .map((part, j) =>
                      j % 2 ? (
                        <code key={j} dir="ltr">
                          {part}
                        </code>
                      ) : (
                        part
                      ),
                    )}
                </p>
              );
            })}
          </div>
        );
      })}
    </article>
  );
}
export function Manuals() {
  const { start } = useApp();
  const { guideLang, tx } = useLang();
  const keys = Object.keys(documents) as DocKey[];
  const [key, setKey] = useState<DocKey>(keys.find((k) => k === start.doc) || 'USER-GUIDE');
  const query = useData<{ content: string }>('manual', { key, locale: guideLang });
  return (
    <>
      <Heading
        title="Documentation"
        subtitle="In-app reference and downloadable guides for Paradise VoteRoll."
      >
        <LanguageSwitch scope="guide" />
        <button
          className="btn primary"
          disabled={!query.data}
          onClick={() => {
            if (query.data)
              saveFile(
                new Blob([query.data.content], { type: 'text/markdown;charset=utf-8' }),
                `Paradise-VoteRoll-${key}-${guideLang}.md`,
              );
          }}
        >
          <Download size={16} />
          {tx('Download guide')}
        </button>
      </Heading>
      <div className="doc-layout">
        <nav className="doc-nav card">
          {keys.map((k) => {
            const Icon = docIcons[k];
            return (
              <button className={key === k ? 'selected' : ''} onClick={() => setKey(k)} key={k}>
                <Icon size={19} />
                <span>
                  <b>{tx(documents[k][0])}</b>
                  <small>{tx(documents[k][1])}</small>
                </span>
                <ChevronRight size={15} />
              </button>
            );
          })}
        </nav>
        <section className="card" lang={guideLang} dir={direction(guideLang)}>
          <Wait query={query} />
          {query.data && <Markdown content={query.data.content} />}
        </section>
      </div>
    </>
  );
}
