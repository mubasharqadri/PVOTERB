import { eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { strFromU8, unzipSync } from 'fflate';
import { readSheet } from 'read-excel-file/node';
import { db } from '@/db';
import { voters, seats } from '@/db/schema';
import { type Account, type VoterDraft, emptyVoter, fmtTime, fmtCnic, today } from '@/lib/model';
import { ensure, Fault, type Input, log, need } from './common';
import { workbook } from './excel';
import { csv } from './csv';
import { translate, timeLabel } from '@/lib/locale';
import { filters, parseVoter } from './validation';
import { whereVoter } from './register';

type Key = Exclude<keyof VoterDraft, 'photo'>;
const columns: Record<Key, string> = {
  name: 'Full name',
  cnic: 'CNIC',
  dob: 'Date of birth',
  constituencyId: 'Constituency code',
  memberSince: 'Member since',
  status: 'Status',
  gender: 'Gender',
  fatherName: 'Father or spouse',
  mobile: 'Mobile',
  issueDate: 'CNIC issue date',
  expiryDate: 'CNIC expiry date',
  lifetime: 'Lifetime CNIC',
  ntn: 'NTN',
  house: 'House #',
  street: 'Street #',
  permanentAddress: 'Permanent address',
  currentAddress: 'Current address',
  city: 'City',
  country: 'Country',
  education: 'Education',
  occupation: 'Occupation',
  business: 'Business name',
  disability: 'Disability',
  deathDate: 'Date of death',
  family: 'Family (JSON)',
  notes: 'Notes',
};
const fields = Object.keys(columns) as Key[];
const headingAliases = new Map(
  Object.values(columns).map((label) => [translate('ur', label).toLowerCase(), label.toLowerCase()]),
);
export function canonicalHeading(heading: string) {
  const key = heading.trim().toLowerCase();
  return headingAliases.get(key) || key;
}
const required: Key[] = ['name', 'cnic', 'dob', 'constituencyId', 'memberSince'];
const selected = Object.fromEntries(fields.map((k) => [k, voters[k]])) as Pick<typeof voters, Key>;
const formatCell = (v: string | boolean | VoterDraft['family']) =>
  Array.isArray(v) ? (v.length ? JSON.stringify(v) : '') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : v;
export async function exportList(me: Account, p: Input, template: boolean) {
  need(me, 'voters', template ? 'import' : 'export');
  const f = filters.parse({ ...p, archive: false });
  const locale = z.enum(['en', 'ur']).default('en').parse(p.locale);
  const t = (s: string) => translate(locale, s);
  const asCsv = !template && p.format === 'csv';
  const list = template
    ? []
    : await db
        .select({ ...selected, constituencyId: seats.code })
        .from(voters)
        .innerJoin(seats, eq(voters.constituencyId, seats.id))
        .where(whereVoter(f))
        .orderBy(voters.number)
        .limit(10001);
  ensure(list.length <= 10000, 'Narrow the filters to 10,000 voters or fewer per workbook.');
  const data = list.map((v) =>
    fields.map((k) => {
      if (k === 'cnic') return fmtCnic(v.cnic);
      const s = formatCell(v[k]);
      return ['status', 'gender', 'lifetime'].includes(k) || (k === 'country' && s === 'Pakistan') ? t(s) : s;
    }),
  );
  const content = {
    title: t(template ? 'Import template' : 'Voter list'),
    locale,
    columns: Object.values(columns).map(t),
    by: me.username,
    time: fmtTime(new Date(), locale) + ' ' + timeLabel(locale),
    caption: '',
    orientation: 'landscape' as const,
    data,
  };
  const name = template ? `VoteRoll-template-${locale}` : `VoteRoll-list-${locale}-${today()}`;
  const file = asCsv ? csv(content, name) : workbook(content, name);
  await log(
    db,
    me,
    'Voters',
    template ? 'Downloaded template' : asCsv ? 'Exported voter CSV' : 'Exported voter list',
    `${list.length} rows · ${locale}`,
  );
  return file;
}
function cell(v: unknown) {
  return v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? '').trim();
}
async function safeSheet(bytes: Buffer) {
  try {
    let total = 0,
      entries = 0;
    const files = unzipSync(bytes, {
      filter: (entry) => {
        total += entry.originalSize;
        if (++entries > 180 || total > 12 * 1024 * 1024)
          throw new Fault('Workbook is too large. Use the supplied template.');
        return /^xl\/worksheets\/sheet\d+\.xml$/.test(entry.name);
      },
    });
    ensure(Object.keys(files).length === 1, 'Use one worksheet per import.');
    const source = strFromU8(Object.values(files)[0]);
    ensure(!/<f(?:\s|>)/.test(source), 'Remove spreadsheet formulas. Only literal values are accepted.');
    for (const m of source.matchAll(/\b(?:r|ref)="(?:[A-Z]+\d+:)?([A-Z]+)(\d+)"/g)) {
      ensure(
        m[1].length <= 2 && Number(m[2]) <= 1001,
        'Keep the sheet within 1,000 data rows. Remove extra formatted rows.',
      );
    }
    return await readSheet(bytes);
  } catch (err) {
    if (err instanceof Fault) throw err;
    throw new Fault('Cannot read this workbook. Use an unprotected .xlsx file based on the template.');
  }
}
export async function importList(me: Account, p: Input) {
  need(me, 'voters', 'import');
  need(me, 'voters', 'add');
  const file = z.string().min(8).max(4200000).parse(p.file);
  const bytes = Buffer.from(file, 'base64');
  ensure(bytes.length <= 3 * 1024 * 1024, 'File must be 3 MB or less.');
  const sheet = await safeSheet(bytes);
  ensure(
    sheet.length >= 2 && sheet.length <= 1001,
    'Supply between 1 and 1,000 voter rows below the header.',
  );
  const headings = sheet[0].map((v) => canonicalHeading(cell(v)));
  const named = headings.filter(Boolean);
  ensure(new Set(named).size === named.length, 'Duplicate or missing column. Use the supplied template.');
  const keys = fields.map((k) => [k, headings.indexOf(columns[k].toLowerCase())] as const);
  for (const k of required)
    ensure(
      headings.includes(columns[k].toLowerCase()),
      `Missing required column: ${columns[k]}. Use the template.`,
    );
  const mapping = new Map((await db.select().from(seats)).map((s) => [s.code, s.id]));
  const values: VoterDraft[] = [];
  const issues: string[] = [];
  const numbers = new Map<string, number>();
  for (let row = 1; row < sheet.length; row++) {
    const cells = sheet[row];
    if (!cells.some((v) => cell(v))) continue;
    try {
      const input: Record<string, unknown> = { ...emptyVoter };
      for (const [key, i] of keys) {
        const raw = cell(cells[i]);
        const aliases =
          key === 'status'
            ? ['Active', 'Inactive', 'Deceased']
            : key === 'gender'
              ? ['Male', 'Female', 'Other', 'Not specified']
              : key === 'lifetime'
                ? ['Yes', 'No']
                : [];
        const s =
          aliases.find((code) => translate('ur', code) === raw || code.toLowerCase() === raw.toLowerCase()) ||
          raw;
        if (i < 0 || !s) continue;
        if (key === 'family') input[key] = JSON.parse(s);
        else if (key === 'lifetime') {
          ensure(/^(yes|no|true|false|0|1)$/i.test(s), 'Lifetime CNIC should be Yes or No.');
          input[key] = /^(yes|true|1)$/i.test(s);
        } else if (key === 'constituencyId') input[key] = mapping.get(s.toUpperCase());
        else input[key] = s;
      }
      ensure(input.constituencyId, 'Unknown constituency code. Create it in Constituencies first.');
      const voter = parseVoter(input);
      ensure(!numbers.has(voter.cnic), 'CNIC appears more than once in this workbook.');
      numbers.set(voter.cnic, row + 1);
      values.push(voter);
    } catch (e) {
      let reason = 'Invalid family JSON or cell value.';
      if (e instanceof Fault) reason = e.message;
      if (e instanceof z.ZodError) {
        const issue = e.issues[0];
        reason = `${columns[issue.path[0] as Key] || 'Field'}: ${issue.message}`;
      }
      issues.push(`Row ${row + 1}: ${reason}`);
    }
  }
  if (numbers.size) {
    const matches = await db
      .select({ cnic: voters.cnic })
      .from(voters)
      .where(inArray(voters.cnic, [...numbers.keys()]));
    for (const match of matches)
      issues.push(`Row ${numbers.get(match.cnic)}: CNIC already registered (check Deleted as well).`);
  }
  ensure(issues.length || values.length, 'The workbook contains no voters.');
  const commit = p.commit === true && !issues.length;
  if (commit) {
    await db.transaction(async (tx) => {
      for (let i = 0; i < values.length; i += 200) await tx.insert(voters).values(values.slice(i, i + 200));
      await log(tx, me, 'Voters', 'Imported Excel list', `${values.length} voters`);
    });
  } else await log(db, me, 'Voters', 'Checked Excel list', `${issues.length} problems`);
  return {
    count: values.length,
    issues: issues.slice(0, 20),
    errors: issues.length,
    commit,
    preview: values.slice(0, 4).map((v) => v.name),
  };
}
