import { and, asc, desc, eq, gte, ilike, isNull, lt, lte, ne, or, sql, count } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { seats, audit, voters, transfers, verifications } from '@/db/schema';
import {
  type Account,
  type Locale,
  maskable,
  type Report,
  type ReportKey,
  reports,
  reportKeys,
  fmtCnic,
  fmtDate,
  fmtTime,
  refNo,
  methods,
  today,
  ageOn,
} from '@/lib/model';
import { type Input, ensure, id, like, log, need, page } from './common';
import { type Filter, filters } from './validation';
import { whereMove, whereVoter, moveFields, checkFields, search, expiring, row } from './register';
import { workbook } from './excel';
import { pdf } from './pdf';
import { csv } from './csv';
import { auditLabels, translate, timeLabel } from '@/lib/locale';
import { type Grid, displayGrid, protectedNumber } from './report-view';

const formats = ['screen', 'excel', 'csv', 'pdf', 'print'] as const;
const limit = 10000;
function grid(columns: string[], data: string[][], widths?: number[]): Grid {
  ensure(
    data.length <= limit,
    'Choose a smaller date range or constituency. A single report supports 10,000 rows.',
  );
  return { columns, data, widths };
}
function timeFilter(f: Filter, col: typeof audit.createdAt | typeof verifications.createdAt) {
  return and(
    f.start ? gte(col, new Date(`${f.start}T00:00:00+05:00`)) : undefined,
    f.end ? lt(col, new Date(Date.parse(`${f.end}T00:00:00+05:00`) + 86400000)) : undefined,
  );
}
function auditFilter(f: Filter) {
  const q = like(f.q);
  const translated = Object.entries(auditLabels)
    .filter(([, v]) => v.includes(f.q))
    .map(([k]) => or(eq(audit.event, k), eq(audit.area, k)));
  return and(
    timeFilter(f, audit.createdAt),
    f.q
      ? or(
          ilike(audit.actor, q),
          ilike(audit.event, q),
          ilike(audit.detail, q),
          ilike(audit.area, q),
          ...translated,
        )
      : undefined,
  );
}
export async function auditList(me: Account, p: Input) {
  need(me, 'audit');
  const f = filters.parse(p),
    condition = auditFilter(f);
  const [[{ total }], rows] = await Promise.all([
    db.select({ total: count() }).from(audit).where(condition),
    db
      .select()
      .from(audit)
      .where(condition)
      .orderBy(desc(audit.id))
      .limit(f.size)
      .offset((f.page - 1) * f.size),
  ]);
  return page(f, total, rows);
}
async function profileGrid(key: string, locale: Locale, mask: boolean) {
  const t = (s: string) => translate(locale, s);
  const cnic = (s: string) => (mask ? protectedNumber(s) : fmtCnic(s));
  const [entry] = await db
    .select({ v: voters, code: seats.code })
    .from(voters)
    .innerJoin(seats, eq(seats.id, voters.constituencyId))
    .where(and(eq(voters.id, key), isNull(voters.deletedAt)));
  ensure(entry, 'Voter not found.', 404);
  const { v, code } = entry;
  const data = [
    ['Voter number', refNo(v.number)],
    ['Full name', v.name],
    ['Father / spouse', v.fatherName],
    ['CNIC', cnic(v.cnic)],
    ['CNIC issued', fmtDate(v.issueDate, locale)],
    ['CNIC expiry', v.lifetime ? t('Lifetime') : fmtDate(v.expiryDate, locale)],
    ['NTN', v.ntn],
    ['Gender', t(v.gender)],
    ['Date of birth', fmtDate(v.dob, locale)],
    ['Age', String(ageOn(v.dob, v.deathDate || today()))],
    ['Constituency', code],
    ['Status', t(v.status)],
    ['Member since', fmtDate(v.memberSince, locale)],
    ['Date of death', fmtDate(v.deathDate, locale)],
    ['Mobile', mask ? protectedNumber(v.mobile, true) : v.mobile],
    ['House / Street', `${v.house || '—'} / ${v.street || '—'}`],
    ['Permanent address', v.permanentAddress],
    ['Current address', v.currentAddress],
    ['City', v.city],
    ['Country', v.country === 'Pakistan' ? t(v.country) : v.country],
    ['Education', v.education],
    ['Occupation', v.occupation],
    ['Business', v.business],
    ['Disability', v.disability],
    ['Notes', v.notes],
  ];
  for (const fields of data) fields[0] = t(fields[0]);
  for (const f of v.family)
    data.push([
      f.relation,
      `${f.name} · ${cnic(f.cnic) || t('No CNIC')} · ${t(f.voter ? 'Voter' : 'Not marked as voter')}`,
    ]);
  return grid(['Field', 'Registration details'], data, [1, 3]);
}
async function build(kind: ReportKey | 'audit', f: Filter, locale: Locale): Promise<Grid> {
  if (kind === 'audit') {
    const list = await db
      .select()
      .from(audit)
      .where(auditFilter(f))
      .orderBy(desc(audit.id))
      .limit(limit + 1);
    return grid(
      ['Time (PKT)', 'User', 'Area', 'Event', 'Details'],
      list.map((i) => [fmtTime(i.createdAt, locale), i.actor, i.area, i.event, i.detail]),
      [1.6, 1, 1, 1.5, 2.2],
    );
  }
  if (kind === 'movements') {
    const list = await db
      .select(moveFields)
      .from(transfers)
      .innerJoin(voters, eq(transfers.voterId, voters.id))
      .where(whereMove(f))
      .orderBy(desc(transfers.date))
      .limit(limit + 1);
    return grid(
      ['Transfer date', 'Voter no.', 'Name', 'From', 'To', 'Reference', 'By'],
      list.map((i) => [fmtDate(i.date, locale), refNo(i.number), i.name, i.from, i.to, i.reference, i.by]),
      [1.1, 1, 1.6, 0.8, 0.8, 1.2, 1],
    );
  }
  if (kind === 'checks') {
    const list = await db
      .select(checkFields)
      .from(verifications)
      .innerJoin(voters, eq(verifications.voterId, voters.id))
      .where(
        and(
          isNull(voters.deletedAt),
          timeFilter(f, verifications.createdAt),
          search(f.q),
          f.seat ? eq(voters.constituencyId, f.seat) : undefined,
        ),
      )
      .orderBy(desc(verifications.createdAt))
      .limit(limit + 1);
    return grid(
      ['Submitted (PKT)', 'Voter no.', 'Name', 'Method', 'Result', 'Reference'],
      list.map((i) => [
        fmtTime(i.createdAt, locale),
        refNo(i.number),
        i.name,
        methods[i.method],
        i.state,
        i.reference,
      ]),
      [1.5, 1, 1.5, 0.8, 1, 1.4],
    );
  }
  const deceased = kind === 'deceased';
  const base = whereVoter({ ...f, start: deceased ? '' : f.start, end: deceased ? '' : f.end });
  if (kind === 'summary') {
    const list = await db
      .select({
        seat: seats.code,
        name: seats.name,
        active: sql<string>`count(*) filter (where ${voters.status}='Active')`,
        inactive: sql<string>`count(*) filter (where ${voters.status}='Inactive')`,
        dead: sql<string>`count(*) filter (where ${voters.status}='Deceased')`,
        abroad: sql<string>`count(*) filter (where ${voters.country}<>'Pakistan' and ${voters.status}<>'Deceased')`,
        total: count(),
      })
      .from(voters)
      .innerJoin(seats, eq(voters.constituencyId, seats.id))
      .where(base)
      .groupBy(seats.id)
      .orderBy(seats.code);
    return grid(
      ['Code', 'Constituency', 'Active', 'Inactive', 'Deceased', 'Overseas', 'Total'],
      list.map((i) => [
        i.seat,
        i.name,
        String(i.active),
        String(i.inactive),
        String(i.dead),
        String(i.abroad),
        String(i.total),
      ]),
      [1, 2.2, 1, 1, 1, 1, 0.8],
    );
  }
  if (kind === 'demographics') {
    const age = sql<number>`extract(year from age(${today()}::date,${voters.dob}))`;
    const bracket = sql<string>`case when ${age}<25 then '18–24' when ${age}<35 then '25–34' when ${age}<45 then '35–44' when ${age}<55 then '45–54' when ${age}<65 then '55–64' else '65+' end`;
    const list = await db
      .select({ bracket, gender: voters.gender, n: count() })
      .from(voters)
      .where(and(base, ne(voters.status, 'Deceased')))
      .groupBy(sql`1,2`)
      .orderBy(sql`1,2`);
    return grid(
      ['Age group', 'Gender', 'Living voters'],
      list.map((r) => [r.bracket, r.gender, String(r.n)]),
    );
  }
  const rule =
    kind === 'overseas'
      ? and(ne(voters.country, 'Pakistan'), ne(voters.status, 'Deceased'))
      : deceased
        ? and(
            eq(voters.status, 'Deceased'),
            f.start ? gte(voters.deathDate, f.start) : undefined,
            f.end ? lte(voters.deathDate, f.end) : undefined,
          )
        : kind === 'expiry'
          ? expiring()
          : kind === 'accessibility'
            ? ne(voters.disability, '')
            : kind === 'families'
              ? sql`jsonb_array_length(${voters.family})>0`
              : undefined;
  const list = await db
    .select({
      ...row,
      expiry: voters.expiryDate,
      death: voters.deathDate,
      assistance: voters.disability,
      family: voters.family,
    })
    .from(voters)
    .innerJoin(seats, eq(voters.constituencyId, seats.id))
    .where(and(base, rule))
    .orderBy(
      kind === 'expiry'
        ? asc(voters.expiryDate)
        : kind === 'overseas'
          ? asc(voters.country)
          : asc(seats.code),
      asc(voters.name),
    )
    .limit(limit + 1);
  switch (kind) {
    case 'deceased':
      return grid(
        ['Voter no.', 'Name', 'CNIC', 'Seat', 'Member since', 'Date of death'],
        list.map((v) => [
          refNo(v.number),
          v.name,
          fmtCnic(v.cnic),
          v.seat,
          fmtDate(v.memberSince, locale),
          fmtDate(v.death, locale),
        ]),
        [1, 1.6, 1.6, 0.8, 1.2, 1.2],
      );
    case 'overseas':
      return grid(
        ['Voter no.', 'Name', 'Seat', 'Country', 'City', 'Mobile'],
        list.map((v) => [refNo(v.number), v.name, v.seat, v.country, v.city, v.mobile]),
        [1, 1.6, 0.8, 1.4, 1.4, 1.3],
      );
    case 'expiry':
      return grid(
        ['Voter no.', 'Name', 'CNIC', 'Seat', 'Expiry date', 'Validity'],
        list.map((v) => [
          refNo(v.number),
          v.name,
          fmtCnic(v.cnic),
          v.seat,
          fmtDate(v.expiry, locale),
          v.expiry < today() ? 'Expired' : 'Due soon',
        ]),
        [1, 1.6, 1.7, 0.9, 1.2, 1],
      );
    case 'accessibility':
      return grid(
        ['Voter no.', 'Name', 'Seat', 'Mobile', 'Disability / assistance'],
        list.map((v) => [refNo(v.number), v.name, v.seat, v.mobile, v.assistance]),
        [1, 1.6, 0.8, 1.4, 2.5],
      );
    case 'families':
      return grid(
        ['Voter no.', 'Voter', 'Family member', 'Relationship', 'Member CNIC', 'Voter member'],
        list.flatMap((v) =>
          v.family.map((m) => [
            refNo(v.number),
            v.name,
            m.name,
            m.relation,
            fmtCnic(m.cnic),
            m.voter ? 'Yes' : 'No',
          ]),
        ),
        [1, 1.5, 1.5, 1.3, 1.6, 0.8],
      );
    default:
      return grid(
        ['Voter no.', 'Name', 'CNIC', 'Seat', 'Mobile', 'Status', 'Member since'],
        list.map((v) => [
          refNo(v.number),
          v.name,
          fmtCnic(v.cnic),
          v.seat,
          v.mobile,
          v.status,
          fmtDate(v.memberSince, locale),
        ]),
        [1.1, 1.7, 1.8, 0.8, 1.35, 1, 1.2],
      );
  }
}
export async function report(me: Account, p: Input) {
  const kind = z.enum(['audit', 'voters', ...reportKeys]).parse(p.kind);
  const format = z.enum(formats).parse(p.format);
  const orientation = z.enum(['portrait', 'landscape']).default('portrait').parse(p.orientation);
  const locale = z.enum(['en', 'ur']).default('en').parse(p.locale);
  const t = (s: string) => translate(locale, s);
  const mask = maskable.includes(kind) && z.boolean().default(false).parse(p.mask);
  need(me, kind, format === 'screen' ? 'view' : format === 'excel' || format === 'csv' ? 'export' : 'print');
  const f = filters.parse({
    q: p.q,
    seat: p.seat,
    start: p.start,
    end: p.end,
    status: kind === 'register' ? p.status : undefined,
  });
  const name = kind === 'audit' ? 'Audit trail' : kind === 'voters' ? 'Voter profile' : reports[kind].title;
  const dateLabel =
    kind === 'checks'
      ? 'Request date'
      : kind === 'movements'
        ? 'Transfer date'
        : kind === 'deceased'
          ? 'Death date'
          : kind === 'audit'
            ? 'Event date'
            : 'Member since';
  let caption = t(
    kind === 'audit' ? 'All events' : kind === 'voters' ? 'Individual registration' : 'All constituencies',
  );
  if (f.seat) {
    const [seat] = await db.select().from(seats).where(eq(seats.id, f.seat));
    ensure(seat, 'Choose a valid constituency.');
    caption = seat.code;
  }
  if (f.status) caption += ' · ' + t(f.status);
  if (f.start || f.end)
    caption += ` · ${t(dateLabel)}: ${f.start || t('Beginning')} ${locale === 'ur' ? 'تا' : 'to'} ${f.end || t('Present')}`;
  if (f.q) caption += ' · ' + t('Filtered');
  if (mask) caption += ' · ' + t('Masked identifiers');
  const base =
    kind === 'voters' ? await profileGrid(id.parse(p.id), locale, mask) : await build(kind, f, locale);
  const info = displayGrid(kind, base, locale, mask);
  const content: Report = {
    ...info,
    by: me.username,
    title: t(name),
    locale,
    time: fmtTime(new Date(), locale) + ' ' + timeLabel(locale),
    orientation,
    caption,
  };
  const filename = `VoteRoll-${kind}-${locale}${mask ? '-masked' : ''}-${today()}`;
  const output =
    format === 'screen'
      ? content
      : format === 'csv'
        ? csv(content, filename)
        : format === 'excel'
          ? workbook(content, filename)
          : await pdf(content, filename);
  await log(
    db,
    me,
    'Reports',
    {
      screen: 'Viewed report',
      excel: 'Exported Excel',
      csv: 'Exported CSV',
      pdf: 'Exported PDF',
      print: 'Prepared print',
    }[format],
    `${name} · ${info.data.length} rows · ${locale}${mask ? ' · masked' : ''}${format === 'csv' ? '' : ' · A4 ' + orientation}`,
  );
  return output;
}
