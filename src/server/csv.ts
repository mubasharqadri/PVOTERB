import type { Report } from '@/lib/model';
import { packet } from './common';

// Quote every field, including embedded line breaks. Spreadsheet programs can evaluate
// formula-like cells even if quoted, so protect those with a leading apostrophe.
function quote(raw: string) {
  const text =
    /^[\s\u0000-\u001f\u200b\u200e\u200f]*[=+@\-＝＋＠－]/u.test(raw) || /^[\t\r\n]/u.test(raw)
      ? "'" + raw
      : raw;
  return '"' + text.replaceAll('"', '""') + '"';
}
export function csv(report: Pick<Report, 'columns' | 'data'>, name: string) {
  const rows = [report.columns, ...report.data].map((row) => row.map(quote).join(','));
  const bytes = new TextEncoder().encode('\uFEFF' + rows.join('\r\n') + '\r\n');
  return packet(bytes, `${name}.csv`, 'text/csv; charset=utf-8');
}
