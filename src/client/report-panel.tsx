'use client';
import { useState } from 'react';
import { ReceiptText, ShieldCheck, Monitor } from 'lucide-react';
import { maskable, type ReportKey, type Report } from '@/lib/model';
import { direction, pageLabel, translate } from '@/lib/locale';
import type { Payload } from './api';
import { LanguageSwitch, useLang } from './language';
import { Alert, ExportBar, Pager, useData, Wait } from './ui';

type Kind = ReportKey | 'audit' | 'voters';
export function ReportTools({
  kind,
  params,
  orientation,
  setOrientation,
}: {
  kind: Kind;
  params: Payload;
  orientation: string;
  setOrientation: (orientation: string) => void;
}) {
  const { tx, mask, setMask } = useLang();
  const [error, setError] = useState('');
  return (
    <div className="report-tools" aria-label={tx('Report options')}>
      <div className="tool-line">
        <LanguageSwitch scope="report" />
        {maskable.includes(kind) && (
          <label className={'mask-choice' + (mask ? ' on' : '')}>
            <input type="checkbox" checked={mask} onChange={(e) => setMask(e.target.checked)} />
            <ShieldCheck size={16} />
            {tx('Mask CNICs & mobiles')}
          </label>
        )}
      </div>
      <ExportBar
        kind={kind}
        params={params}
        orientation={orientation}
        setOrientation={setOrientation}
        error={setError}
      />
      {error && <Alert text={error} />}
    </div>
  );
}
export function ReportView({
  kind,
  params,
  orientation,
}: {
  kind: ReportKey | 'voters';
  params: Payload;
  orientation: string;
}) {
  const { reportLang, mask } = useLang();
  const query = useData<Report>('report', {
    ...params,
    kind,
    orientation,
    locale: reportLang,
    mask: maskable.includes(kind) && mask,
    format: 'screen',
  });
  if (!query.data) return <Wait query={query} />;
  return <Preview d={query.data} />;
}
function Preview({ d }: { d: Report }) {
  const [page, setPage] = useState(1);
  const locale = d.locale || 'en';
  const t = (s: string) => translate(locale, s);
  const size = d.orientation === 'landscape' ? 15 : 24;
  const end = Math.max(1, Math.ceil(d.data.length / size));
  return (
    <div className="report-preview" dir={direction(locale)} lang={locale}>
      <div className="report-meta">
        <div>
          <b>
            <Monitor size={15} />
            {t('Screen view')} · {d.title}
          </b>
          <span>{d.caption}</span>
        </div>
        <span>
          {t('Printed by')}: <bdi dir="ltr">{d.by}</bdi>
        </span>
        <span>
          {t('Print time')}: {d.time}
        </span>
        <b>{pageLabel(locale, page, end)}</b>
      </div>
      {d.data.length ? (
        <div className="table-wrap">
          <table className="report-table">
            <thead>
              <tr>
                {d.columns.map((c, i) => (
                  <th key={i}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {d.data.slice((page - 1) * size, page * size).map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j}>
                      <bdi dir={/^[+•\d -]+$/.test(cell) ? 'ltr' : 'auto'}>{cell || '—'}</bdi>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">
          <div className="empty-icon">
            <ReceiptText size={23} />
          </div>
          <h3>{t('No matching records')}</h3>
          <p>{t('Try another constituency or date range.')}</p>
        </div>
      )}
      <Pager language={locale} info={{ total: d.data.length, page, size }} setPage={setPage} />
    </div>
  );
}
export function ProfileReport({ id }: { id: string }) {
  const [orientation, setOrientation] = useState('portrait');
  return (
    <div className="card report-profile">
      <ReportTools kind="voters" params={{ id }} orientation={orientation} setOrientation={setOrientation} />
      <ReportView kind="voters" params={{ id }} orientation={orientation} />
    </div>
  );
}
