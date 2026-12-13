'use client';
import { useLang } from './language';

import {
  ArrowRight,
  ArrowLeftRight,
  BookOpen,
  CalendarClock,
  ChartColumn,
  ChevronRight,
  FileSpreadsheet,
  Globe,
  LogIn,
  MapPin,
  Plus,
  UsersRound,
  UserRoundCheck,
  type LucideIcon,
} from 'lucide-react';
import { type Counts, refNo, fmtDate } from '@/lib/model';
import { useApp, useData, Badge, Empty, Person, Wait } from './ui';

export function Dashboard() {
  const { tx, locale } = useLang();
  const { me, can, go, pop } = useApp();
  const query = useData<Counts>('dashboard');
  const d = query.data;
  const stats: [string, number, LucideIcon, string, (() => void) | undefined][] = [
    ['Total voters', d?.total || 0, UsersRound, 'mint', can('voters') ? () => go('voters') : undefined],
    [
      'Active voters',
      d?.active || 0,
      UserRoundCheck,
      'blue',
      can('voters') ? () => go('voters', { status: 'Active' }) : undefined,
    ],
    [
      'Overseas voters',
      d?.abroad || 0,
      Globe,
      'violet',
      can('overseas') ? () => go('reports', { kind: 'overseas' }) : undefined,
    ],
    [
      'CNIC expiry alerts',
      d?.expiring || 0,
      CalendarClock,
      'gold',
      can('expiry') ? () => go('reports', { kind: 'expiry' }) : undefined,
    ],
  ];
  return (
    <div className="dashboard stack-lg">
      <section className="greeting">
        <div>
          <h1>
            {tx('Welcome,')}{' '}
            {me.name.split(' ')[0] === 'System' ? tx('Administrator') : me.name.split(' ')[0]}
          </h1>
          <p>{tx('Here’s your voter registration overview.')}</p>
          <div className="actions">
            {can('voters', 'add') && (
              <button className="btn primary" onClick={() => pop({ kind: 'form' })}>
                <Plus size={17} />
                {tx('Add voter')}{' '}
              </button>
            )}
            {can('voters', 'import') ? (
              <button className="btn" onClick={() => pop({ kind: 'import' })}>
                <FileSpreadsheet size={16} />
                {tx('Import Excel')}{' '}
              </button>
            ) : can('voters') ? (
              <button className="btn" onClick={() => go('voters')}>
                <UsersRound size={16} />
                {tx('View voters')}{' '}
              </button>
            ) : null}
          </div>
        </div>
      </section>
      <Wait query={query} />
      {d && (
        <>
          {d.requests > 0 && (
            <button className="request-alert" onClick={() => go('users')}>
              <LogIn size={18} />
              {locale === 'ur'
                ? `پاس ورڈ کی ${d.requests} درخواستیں زیر التوا ہیں`
                : `${d.requests} pending password reset ${d.requests === 1 ? 'request' : 'requests'}`}
              <ChevronRight size={16} />
            </button>
          )}
          <div className="metric-grid">
            {stats.map(([label, value, Icon, tone, open]) => {
              const card = (
                <>
                  <div>
                    <small>{tx(label)}</small>
                    <strong>{value.toLocaleString()}</strong>
                  </div>
                  <span className={'tile-icon ' + tone}>
                    <Icon size={21} />
                  </span>
                </>
              );
              return open ? (
                <button key={label} className="metric card" onClick={open}>
                  {card}
                </button>
              ) : (
                <div key={label} className="metric card">
                  {card}
                </div>
              );
            })}
          </div>
          <section className="dashboard-lower">
            {can('voters') && (
              <div className="card recent">
                <div className="card-head">
                  <h2>{tx('Recent registrations')}</h2>
                  <button className="text-btn" onClick={() => go('voters')}>
                    {tx('View all')} <ArrowRight size={15} />
                  </button>
                </div>
                {d.latest.length ? (
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>{tx('Voter')}</th>
                          <th>{tx('Seat')}</th>
                          <th>{tx('Member since')}</th>
                          <th>{tx('Status')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {d.latest.map((v) => (
                          <tr key={v.id}>
                            <td>
                              <Person
                                name={v.name}
                                sub={refNo(v.number)}
                                action={() => pop({ kind: 'view', id: v.id })}
                              />
                            </td>
                            <td>{v.seat}</td>
                            <td>{fmtDate(v.memberSince, locale)}</td>
                            <td>
                              <Badge value={v.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <Empty
                    title="No voters registered yet"
                    text={
                      can('voters', 'add')
                        ? 'Add the first voter or import an Excel list to get started.'
                        : 'New registrations will appear here.'
                    }
                    icon={UsersRound}
                  >
                    {can('voters', 'add') && (
                      <button className="text-btn" onClick={() => pop({ kind: 'form' })}>
                        <Plus size={15} />
                        {tx('Register a voter')}{' '}
                      </button>
                    )}
                  </Empty>
                )}
              </div>
            )}
            <div className="card chart">
              <div className="card-head">
                <h2>{tx('By constituency')}</h2>
                {can('seats') && (
                  <button className="text-btn" onClick={() => go('seats')}>
                    {tx('Manage')} <ArrowRight size={15} />
                  </button>
                )}
              </div>
              <div className="chart-body">
                {d.chart.length ? (
                  d.chart.map((s) => (
                    <div className="chart-item" key={s.label}>
                      <div>
                        <span>{s.label}</span>
                        <strong>{s.value.toLocaleString()}</strong>
                      </div>
                      <div className="chart-track">
                        <i style={{ width: `${d.total ? (s.value / d.total) * 100 : 0}%` }} />
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty
                    title="No constituencies"
                    text="Create a constituency before registering voters."
                    icon={MapPin}
                  />
                )}
              </div>
              <div className="chart-note">
                <span>
                  {tx('Transfers')} <b>{d.transfers}</b>
                </span>
                <span>
                  {tx('Deceased')} <b>{d.deceased}</b>
                </span>
              </div>
            </div>
          </section>
          <section className="quick-grid">
            {can('transfers', 'add') && (
              <button className="card" onClick={() => pop({ kind: 'transfer' })}>
                <ArrowLeftRight size={19} />
                {tx('Transfer a vote')} <ChevronRight size={16} />
              </button>
            )}
            {can('register') && (
              <button className="card" onClick={() => go('reports', { kind: 'register' })}>
                <ChartColumn size={19} />
                {tx('Voter register report')} <ChevronRight size={16} />
              </button>
            )}
            {can('docs') && (
              <button className="card" onClick={() => go('docs')}>
                <BookOpen size={19} />
                {tx('Documentation')} <ChevronRight size={16} />
              </button>
            )}
          </section>
        </>
      )}
    </div>
  );
}
