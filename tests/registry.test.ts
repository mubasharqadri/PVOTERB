import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSheet } from 'read-excel-file/node';
import { unzipSync, strFromU8 } from 'fflate';
import {
  type Account,
  type Report,
  allGrants,
  allowed,
  ageOn,
  emptyVoter,
  fmtCnic,
  reportKeys,
  maskCnic,
} from '@/lib/model';
import { parseVoter, filters } from '@/server/validation';
import { compareVersion } from '@/server/common';
import { canonicalHeading } from '@/server/exchange';
test('Urdu import preserves the family column including mixed-case JSON labels', () => {
  assert.equal(canonicalHeading('خاندان (JSON)'), canonicalHeading('Family (JSON)'));
  assert.equal(canonicalHeading('  خاندان (json) '), 'family (json)');
});
import { passwordHash, matches } from '@/server/password';
import { workbook, column } from '@/server/excel';
import { pdf, visualRuns } from '@/server/pdf';
import { csv } from '@/server/csv';
import { displayGrid } from '@/server/report-view';
import { pageLabel, translate, feedback, language } from '@/lib/locale';
import { reports, modules, documents } from '@/lib/model';

// Synthetic data for pure validation and rendering only. No database writes.
const base = {
  ...emptyVoter,
  name: 'Example Person',
  cnic: '00000-0000000-0',
  constituencyId: '00000000-0000-4000-a000-000000000001',
  memberSince: '2020-01-01',
  dob: '1990-09-10',
};
test('age uses the actual birthday and is not a stored counter', () => {
  assert.equal(ageOn('1990-09-10', '2024-09-09'), 33);
  assert.equal(ageOn('1990-09-10', '2024-09-10'), 34);
  assert.equal(ageOn('', '2024-09-10'), null);
  assert.throws(() => parseVoter({ ...base, dob: '2020-01-01' }));
});
test('CNIC is normalized, formatted and masked without losing zeroes', () => {
  assert.equal(parseVoter(base).cnic, '0000000000000');
  assert.equal(fmtCnic('0000000000000'), base.cnic);
  assert.equal(maskCnic(base.cnic.replaceAll('-', '')), '•••••-••••000-0');
  assert.throws(() => parseVoter({ ...base, cnic: '123' }));
  assert.throws(() => parseVoter({ ...base, cnic: '00000-0000000-X' }));
});
test('expiry, residence and death rules apply to both manual records and imports', () => {
  assert.throws(() => parseVoter({ ...base, issueDate: '2015-01-01', expiryDate: '2014-12-31' }));
  assert.equal(parseVoter({ ...base, lifetime: true, expiryDate: '2025-01-01' }).expiryDate, '');
  assert.throws(() => parseVoter({ ...base, country: 'UAE', city: '' }));
  assert.equal(parseVoter({ ...base, country: 'pakistan' }).country, 'Pakistan');
  assert.throws(() => parseVoter({ ...base, status: 'Deceased', deathDate: '2018-08-01' }));
  assert.equal(parseVoter({ ...base, status: 'Deceased', deathDate: '2022-03-04' }).deathDate, '2022-03-04');
  assert.throws(() => filters.parse({ start: '2024-04-01', end: '2024-01-01' }));
});
test('household identities must be distinct; omitted references are allowed', () => {
  const member = { name: 'Test Relative', relation: 'Sibling', cnic: '', voter: false };
  assert.throws(() => parseVoter({ ...base, family: [{ ...member, cnic: base.cnic }] }));
  assert.equal(parseVoter({ ...base, family: [member] }).family.length, 1);
});
test('permissions require View and separate Excel from printing', () => {
  const me: Account = {
    name: 'Example',
    username: 'officer',
    role: 'Example',
    roleId: '',
    id: '',
    admin: false,
    grants: { voters: ['add'], register: ['view', 'print'] },
    mustChange: false,
    expires: 0,
  };
  assert.equal(allowed(me, 'voters', 'add'), false);
  assert.equal(allowed(me, 'register', 'print'), true);
  assert.equal(allowed(me, 'register', 'export'), false);
  assert.equal(allowed(me, 'roles'), false);
  for (const key of reportKeys) assert.deepEqual(allGrants()[key], ['view', 'print', 'export']);
  assert.throws(() => compareVersion(1, 2));
});
test('salted scrypt hashes are unique and verify only matching input', async () => {
  const sample = crypto.randomUUID();
  const digest = await passwordHash(sample);
  assert.notEqual(digest, await passwordHash(sample));
  assert.equal(await matches(sample, digest), true);
  assert.equal(await matches(sample + 'X', digest), false);
});
const report: Report = {
  title: 'Test report',
  caption: 'Local test',
  columns: ['ID', 'Text'],
  data: [
    ['00120', '=literal & < >'],
    ['00012', 'معذوری 1'],
  ],
  orientation: 'landscape',
  by: 'operator',
  time: '01 Jan 2025 12:00:00 PKT',
};
test('XLSX data round trips without converting identifiers or expressions', async () => {
  assert.equal(column(0), 'A');
  assert.equal(column(26), 'AA');
  const bytes = Buffer.from(await workbook(report, 'test').arrayBuffer());
  const cells = await readSheet(bytes);
  assert.deepEqual(cells, [report.columns, ...report.data]);
  const sheet = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
  assert.match(sheet, /paperSize="9" orientation="landscape"/);
  assert.match(sheet, /Page &amp;P of &amp;N/);
  assert.match(sheet, /Printed by: operator/);
  assert.match(sheet, /Print time:/);
  assert.doesNotMatch(sheet, /<f>/);
  const totals = workbook({ ...report, columns: ['Code', 'Total'], data: [['0001', '12']] }, 'totals');
  const table = await readSheet(Buffer.from(await totals.arrayBuffer()));
  assert.deepEqual(table[1], ['0001', 12]);
});
test('A4 reports produce multiple vector PDF pages in both orientations', async () => {
  for (const orientation of ['portrait', 'landscape'] as const) {
    const result = await pdf(
      { ...report, orientation, data: Array.from({ length: 90 }, (_, i) => report.data[i % 2]) },
      'test',
    );
    const body = Buffer.from(await result.arrayBuffer()).toString('latin1');
    assert.match(body, /^%PDF-/);
    assert.ok((body.match(/\/Type \/Page\b/g) || []).length > 1);
    assert.doesNotMatch(body, /\/Subtype \/Image/);
  }
});

test('Urdu and Arabic digits normalize to the same CNIC and phone, with canonical residence', () => {
  const v = parseVoter({ ...base, cnic: '۰۱۲۳۴-۵۶۷۸۹۰۱-۲', mobile: '٠٣٠٠١٢٣٤٥٦٧', country: 'پاکستان' });
  assert.equal(v.cnic, '0123456789012');
  assert.equal(v.mobile, '03001234567');
  assert.equal(v.country, 'Pakistan');
});
test('all reports, modules, and guides have Urdu labels and English fallback', () => {
  const labels = [
    ...Object.values(modules),
    ...Object.values(reports).flatMap((r) => [r.title, r.description]),
    ...Object.values(documents).flat(),
  ];
  for (const s of labels) {
    assert.match(translate('ur', s), /\p{Script=Arabic}/u, s);
    assert.equal(translate('en', s), s);
  }
  assert.equal(language('invalid'), 'en');
  assert.equal(pageLabel('ur', 7, 13), 'صفحہ 7 از 13');
  assert.match(feedback('ur', 'Row 4: CNIC must contain exactly 13 digits.'), /^قطار 4: .*13/);
});
test('report translation changes system fields only and redacts structured identifiers when selected', () => {
  const source = {
    columns: ['Name', 'Status', 'CNIC', 'Mobile'],
    data: [['Active', 'Active', '00000-0000123-4', '03000001111']],
  };
  const table = displayGrid('register', source, 'ur', true);
  assert.equal(table.data[0][0], 'Active');
  assert.equal(table.data[0][1], 'فعال');
  assert.deepEqual(table.data[0].slice(2), ['•••••-••••123-4', '••••••1111']);
  assert.equal(displayGrid('register', source, 'en', false).data[0][2], '00000-0000123-4');
});
test('UTF-8 CSV preserves Urdu, quotes, commas and line breaks; formula prefixes are protected', async () => {
  const response = csv(
    {
      columns: ['نام', 'نوٹس'],
      data: [
        ['فاطمہ', 'A, "B"\nC'],
        ['=1+2', '@sample'],
      ],
    },
    'test-ur',
  );
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(bytes.subarray(0, 3).toString('hex'), 'efbbbf');
  assert.match(response.headers.get('content-type') || '', /^text\/csv/);
  assert.equal(
    bytes.subarray(3).toString(),
    `"نام","نوٹس"\r\n"فاطمہ","A, ""B""\nC"\r\n"'=1+2","'@sample"\r\n`,
  );
});
test('Urdu workbooks mirror columns, preserve totals and use Urdu print headings', async () => {
  const book = workbook(
    { ...report, locale: 'ur', title: 'حلقوں کا خلاصہ', columns: ['کوڈ', 'کل'], data: [['0045', '54']] },
    'report-ur',
  );
  const bytes = Buffer.from(await book.arrayBuffer());
  const sheet = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']);
  assert.match(sheet, /rightToLeft="1"/);
  assert.match(sheet, /صفحہ &amp;P از &amp;N/);
  assert.match(sheet, /پرنٹ کا وقت/);
  assert.deepEqual((await readSheet(bytes))[1], ['0045', 54]);
});
test('mixed-script PDF runs keep numbers together and paginate Urdu text', async () => {
  const runs = visualRuns('صفحہ 12 از 35');
  assert(runs.includes('12'));
  assert(runs.indexOf('35') < runs.indexOf('12'));
  const output = await pdf(
    {
      ...report,
      locale: 'ur',
      title: 'ووٹر رجسٹر',
      columns: ['نام', 'نمبر'],
      data: Array.from({ length: 92 }, (_, i) => ['علی احمد', `VR-${i}`]),
    },
    'register-ur',
  );
  const body = Buffer.from(await output.arrayBuffer()).toString('latin1');
  assert.ok((body.match(/\/Type \/Page\b/g) || []).length > 1);
  assert.doesNotMatch(body, /\/Subtype \/Image/);
});
