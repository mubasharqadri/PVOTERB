import { type Report, type ReportKey, type Locale, maskCnic, digits } from '@/lib/model';
import { auditDetail, auditText, translate } from '@/lib/locale';

type Kind = ReportKey | 'audit' | 'voters';
export type Grid = Pick<Report, 'columns' | 'data' | 'widths'>;
export function protectedNumber(value: string, phone = false) {
  if (!value) return '';
  return phone ? `••••••${digits(value).slice(-4)}` : maskCnic(digits(value));
}
// Never run free-text data through the label dictionary. The profile has its own field/value schema.
const knownValues: Partial<Record<Kind, string[]>> = {
  register: ['Status'],
  families: ['Voter member'],
  checks: ['Method', 'Result'],
  expiry: ['Validity'],
  demographics: ['Gender'],
};
export function displayGrid(kind: Kind, base: Grid, locale: Locale, masked: boolean): Grid {
  const t = (s: string) => translate(locale, s);
  if (kind === 'voters') return { ...base, columns: base.columns.map(t) };
  const data = base.data.map((row) =>
    row.map((value, i) => {
      const key = base.columns[i];
      if (kind === 'audit') {
        if (key === 'Event' || key === 'Area') return auditText(locale, value);
        if (key === 'Details' || (key === 'User' && ['System console', 'Unauthenticated'].includes(value)))
          return auditDetail(locale, value);
      }
      if (masked && ['CNIC', 'Member CNIC', 'Mobile'].includes(key))
        return protectedNumber(value, key === 'Mobile');
      return knownValues[kind]?.includes(key) ? t(value) : value;
    }),
  );
  return { columns: base.columns.map(t), data, widths: base.widths };
}
