import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNotNull,
  isNull,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { latinDigits } from '@/lib/model';
import { seats, transfers, users, verifications, voters } from '@/db/schema';
import { type Account, allowed, provinces, refNo, today, digits } from '@/lib/model';
import { type Input, compareVersion, ensure, id, like, log, need, page, past, text, title } from './common';
import { type Filter, filters, parseVoter, cleanPhoto } from './validation';

export const expiring = () =>
  and(
    ne(voters.expiryDate, ''),
    lte(voters.expiryDate, new Date(Date.parse(today()) + 90 * 86400000).toISOString().slice(0, 10)),
    ne(voters.status, 'Deceased'),
  );
export const row = {
  id: voters.id,
  number: voters.number,
  version: voters.version,
  name: voters.name,
  cnic: voters.cnic,
  seat: seats.code,
  status: voters.status,
  city: voters.city,
  country: voters.country,
  memberSince: voters.memberSince,
  mobile: voters.mobile,
  dob: voters.dob,
  deletedAt: voters.deletedAt,
  constituencyId: voters.constituencyId,
};
export const moveFields = {
  id: transfers.id,
  voterId: transfers.voterId,
  name: voters.name,
  number: voters.number,
  from: transfers.from,
  to: transfers.to,
  date: transfers.date,
  reference: transfers.reference,
  note: transfers.note,
  by: transfers.by,
};
export const checkFields = {
  id: verifications.id,
  voterId: verifications.voterId,
  name: voters.name,
  number: voters.number,
  method: verifications.method,
  state: verifications.state,
  createdAt: verifications.createdAt,
  checkedAt: verifications.checkedAt,
  by: verifications.by,
  reference: verifications.reference,
  actionUrl: verifications.actionUrl,
};
export function search(q: string) {
  if (!q) return undefined;
  const original = q;
  q = latinDigits(q);
  const numeric = digits(q);
  const number = Number(numeric);
  if (/^VR-\d+$/i.test(q)) return eq(voters.number, number > 0 && number < 2147483647 ? number : -1);
  const match = like(q);
  return or(
    ilike(voters.name, match),
    original !== q ? ilike(voters.name, like(original)) : undefined,
    ilike(voters.mobile, match),
    ilike(voters.city, match),
    ilike(voters.country, match),
    numeric && /^[\d -]+$/.test(q) ? ilike(voters.cnic, like(numeric)) : undefined,
    /^\d+$/.test(q) && number > 0 && number < 2147483647 ? eq(voters.number, number) : undefined,
  );
}
export function whereVoter(f: Filter) {
  return and(
    f.archive ? isNotNull(voters.deletedAt) : isNull(voters.deletedAt),
    search(f.q),
    f.seat ? eq(voters.constituencyId, f.seat) : undefined,
    f.status ? eq(voters.status, f.status) : undefined,
    f.residence === 'Abroad'
      ? ne(voters.country, 'Pakistan')
      : f.residence === 'Pakistan'
        ? eq(voters.country, 'Pakistan')
        : undefined,
    f.start ? gte(voters.memberSince, f.start) : undefined,
    f.end ? lte(voters.memberSince, f.end) : undefined,
    f.special === 'Expiring'
      ? expiring()
      : f.special === 'Accessibility'
        ? ne(voters.disability, '')
        : f.special === 'Transferred'
          ? inArray(voters.id, db.select({ id: transfers.voterId }).from(transfers))
          : undefined,
  );
}
export function whereMove(f: Filter) {
  return and(
    isNull(voters.deletedAt),
    search(f.q),
    f.seat ? or(eq(transfers.fromId, f.seat), eq(transfers.toId, f.seat)) : undefined,
    f.start ? gte(transfers.date, f.start) : undefined,
    f.end ? lte(transfers.date, f.end) : undefined,
  );
}
export async function listVoters(me: Account, p: Input) {
  need(me, 'voters');
  const f = filters.parse(p);
  if (f.archive) need(me, 'voters', 'delete');
  const condition = whereVoter(f);
  const [[{ total }], items] = await Promise.all([
    db.select({ total: count() }).from(voters).where(condition),
    db
      .select(row)
      .from(voters)
      .innerJoin(seats, eq(voters.constituencyId, seats.id))
      .where(condition)
      .orderBy(desc(voters.number))
      .limit(f.size)
      .offset((f.page - 1) * f.size),
  ]);
  await log(
    db,
    me,
    'Voters',
    f.archive ? 'Viewed deleted records' : 'Viewed register',
    `${items.length} rows · page ${f.page}`,
  );
  return page(f, total, items);
}
export async function pickVoter(me: Account, p: Input) {
  const scope = z.enum(['transfers', 'identity']).parse(p.scope);
  need(me, scope, 'add');
  const q = text().parse(p.q);
  if (!q) return [];
  const result = await db
    .select({
      id: voters.id,
      name: voters.name,
      number: voters.number,
      version: voters.version,
      seat: seats.code,
      constituencyId: voters.constituencyId,
    })
    .from(voters)
    .innerJoin(seats, eq(seats.id, voters.constituencyId))
    .where(and(search(q), isNull(voters.deletedAt), ne(voters.status, 'Deceased')))
    .orderBy(voters.name)
    .limit(15);
  await log(db, me, 'Voters', 'Voter lookup', scope);
  return result;
}
export async function profile(me: Account, p: Input) {
  need(me, 'voters');
  const key = id.parse(p.id);
  const [found] = await db
    .select({ voter: voters, seat: seats.code })
    .from(voters)
    .innerJoin(seats, eq(seats.id, voters.constituencyId))
    .where(eq(voters.id, key));
  ensure(found, 'Voter not found.', 404);
  if (found.voter.deletedAt) need(me, 'voters', 'delete');
  const family = found.voter.family.map((f) => f.cnic).filter(Boolean);
  const [moves, checks, links] = await Promise.all([
    allowed(me, 'transfers')
      ? db
          .select(moveFields)
          .from(transfers)
          .innerJoin(voters, eq(transfers.voterId, voters.id))
          .where(eq(transfers.voterId, key))
          .orderBy(desc(transfers.createdAt))
      : [],
    allowed(me, 'identity')
      ? db
          .select(checkFields)
          .from(verifications)
          .innerJoin(voters, eq(verifications.voterId, voters.id))
          .where(eq(verifications.voterId, key))
          .orderBy(desc(verifications.createdAt))
      : [],
    family.length
      ? db
          .select({ id: voters.id, cnic: voters.cnic })
          .from(voters)
          .where(and(isNull(voters.deletedAt), inArray(voters.cnic, family)))
      : [],
  ]);
  await log(db, me, 'Voters', 'Opened voter profile', refNo(found.voter.number));
  return {
    voter: { ...found.voter, seat: found.seat },
    moves,
    checks: checks.map((c) => ({ ...c, actionUrl: allowed(me, 'identity', 'update') ? c.actionUrl : '' })),
    links: Object.fromEntries(links.map((v) => [v.cnic, v.id])),
  };
}
export async function saveVoter(me: Account, p: Input) {
  const key = p.id ? id.parse(p.id) : null;
  need(me, 'voters', key ? 'update' : 'add');
  const input = parseVoter(p.voter);
  const cleaned = await cleanPhoto(input.photo);
  return db.transaction(async (tx) => {
    const [old] = key
      ? await tx
          .select()
          .from(voters)
          .where(and(eq(voters.id, key), isNull(voters.deletedAt)))
          .for('update')
      : [];
    if (key) {
      ensure(old, 'Voter not found.', 404);
      compareVersion(p.version, old.version);
      ensure(old.constituencyId === input.constituencyId, 'Use Vote transfers to change constituency.');
      const [history] = await tx
        .select({ first: sql<string>`min(${transfers.date})`, last: sql<string>`max(${transfers.date})` })
        .from(transfers)
        .where(eq(transfers.voterId, key));
      ensure(
        !history.first || history.first >= input.memberSince,
        'Membership cannot begin after a transfer.',
      );
      ensure(
        !input.deathDate || !history.last || history.last <= input.deathDate,
        'Death cannot precede an existing transfer.',
      );
    }
    input.photo = old && old.photo === input.photo ? old.photo : cleaned;
    if (
      old &&
      (old.cnic !== input.cnic ||
        old.dob !== input.dob ||
        old.name !== input.name ||
        old.issueDate !== input.issueDate ||
        old.expiryDate !== input.expiryDate ||
        old.photo !== input.photo ||
        input.status === 'Deceased')
    ) {
      await tx
        .update(verifications)
        .set({ state: 'Superseded', actionUrl: '' })
        .where(
          and(
            eq(verifications.voterId, old.id),
            inArray(verifications.state, ['Queued', 'Pending', 'Verified']),
          ),
        );
    }
    const result =
      key && old
        ? await tx
            .update(voters)
            .set({ ...input, version: old.version + 1, updatedAt: new Date() })
            .where(eq(voters.id, key))
            .returning({ id: voters.id, number: voters.number })
        : await tx.insert(voters).values(input).returning({ id: voters.id, number: voters.number });
    const changed = old
      ? (Object.keys(input) as (keyof typeof input)[])
          .filter((k) => JSON.stringify(old[k]) !== JSON.stringify(input[k]))
          .join(', ')
      : '';
    await log(
      tx,
      me,
      'Voters',
      old ? 'Updated voter' : 'Registered voter',
      refNo(result[0].number) + (changed ? ' · ' + changed : ''),
    );
    return result[0];
  });
}
export async function removeVoter(me: Account, p: Input) {
  need(me, 'voters', 'delete');
  const key = id.parse(p.id),
    restore = p.restore === true;
  return db.transaction(async (tx) => {
    const [old] = await tx.select().from(voters).where(eq(voters.id, key)).for('update');
    ensure(old && Boolean(old.deletedAt) === restore, 'This record is no longer available.', 409);
    compareVersion(p.version, old.version);
    await tx
      .update(voters)
      .set({ version: old.version + 1, updatedAt: new Date(), deletedAt: restore ? null : new Date() })
      .where(eq(voters.id, key));
    if (!restore)
      await tx
        .update(verifications)
        .set({ state: 'Cancelled', actionUrl: '' })
        .where(and(eq(verifications.voterId, key), inArray(verifications.state, ['Queued', 'Pending'])));
    await log(tx, me, 'Voters', restore ? 'Restored voter' : 'Deleted voter', refNo(old.number));
    return { ok: true };
  });
}
export async function seatList(me: Account, lookup = false) {
  if (!lookup) need(me, 'seats');
  if (lookup)
    return db.select({ id: seats.id, code: seats.code, name: seats.name }).from(seats).orderBy(seats.code);
  return db
    .select({
      id: seats.id,
      code: seats.code,
      name: seats.name,
      district: seats.district,
      province: seats.province,
      count: count(voters.id),
    })
    .from(seats)
    .leftJoin(voters, and(eq(voters.constituencyId, seats.id), isNull(voters.deletedAt)))
    .groupBy(seats.id)
    .orderBy(seats.code);
}
export async function seatAction(me: Account, p: Input, remove = false) {
  const key = p.id || remove ? id.parse(p.id) : null;
  need(me, 'seats', remove ? 'delete' : key ? 'update' : 'add');
  return db.transaction(async (tx) => {
    if (remove && key) {
      const [removed] = await tx.delete(seats).where(eq(seats.id, key)).returning({ code: seats.code });
      ensure(removed, 'Constituency not found.', 404);
      await log(tx, me, 'Constituencies', 'Deleted constituency', removed.code);
      return { ok: true };
    }
    const input = z
      .object({
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z0-9][A-Z0-9 .\/-]{0,23}$/, 'Enter a short constituency code.'),
        name: title(),
        district: title(80),
        province: z.enum(provinces as [string, ...string[]]),
      })
      .parse(p);
    const [result] = key
      ? await tx.update(seats).set(input).where(eq(seats.id, key)).returning({ id: seats.id })
      : await tx.insert(seats).values(input).returning({ id: seats.id });
    ensure(result, 'Constituency not found.', 404);
    await log(tx, me, 'Constituencies', key ? 'Updated constituency' : 'Created constituency', input.code);
    return result;
  });
}
export async function listTransfers(me: Account, p: Input) {
  need(me, 'transfers');
  const f = filters.parse(p),
    condition = whereMove(f);
  const [[{ total }], items] = await Promise.all([
    db
      .select({ total: count() })
      .from(transfers)
      .innerJoin(voters, eq(transfers.voterId, voters.id))
      .where(condition),
    db
      .select(moveFields)
      .from(transfers)
      .innerJoin(voters, eq(transfers.voterId, voters.id))
      .where(condition)
      .orderBy(desc(transfers.date), desc(transfers.createdAt))
      .limit(f.size)
      .offset((f.page - 1) * f.size),
  ]);
  await log(db, me, 'Transfers', 'Viewed transfer history');
  return page(f, total, items);
}
export async function transfer(me: Account, p: Input) {
  need(me, 'transfers', 'add');
  const data = z.object({ voterId: id, toId: id, date: past, reference: text(80), note: text(300) }).parse(p);
  return db.transaction(async (tx) => {
    const [v] = await tx
      .select(row)
      .from(voters)
      .innerJoin(seats, eq(voters.constituencyId, seats.id))
      .where(and(eq(voters.id, data.voterId), isNull(voters.deletedAt)))
      .for('update');
    ensure(v && v.status !== 'Deceased', 'Select an eligible voter.');
    compareVersion(p.version, v.version);
    ensure(v.constituencyId !== data.toId, 'Select a different constituency.');
    const [seat] = await tx.select().from(seats).where(eq(seats.id, data.toId));
    ensure(seat, 'Choose the receiving constituency.');
    const [last] = await tx
      .select()
      .from(transfers)
      .where(eq(transfers.voterId, v.id))
      .orderBy(desc(transfers.date))
      .limit(1);
    ensure(
      data.date >= (last?.date || v.memberSince),
      'Transfer date cannot precede membership or an earlier transfer.',
    );
    await tx
      .insert(transfers)
      .values({ ...data, fromId: v.constituencyId, from: v.seat, to: seat.code, by: me.username });
    await tx
      .update(voters)
      .set({ constituencyId: data.toId, version: v.version + 1, updatedAt: new Date() })
      .where(eq(voters.id, v.id));
    await log(
      tx,
      me,
      'Transfers',
      'Transferred vote',
      `${refNo(v.number)} · ${v.seat} → ${seat.code} · ${data.date}`,
    );
    return { ok: true };
  });
}
export async function dashboard(me: Account) {
  need(me, 'dashboard');
  const [[stats], [moved], chart, latest, [requests]] = await Promise.all([
    db
      .select({
        total: count(),
        active: sql<number>`count(*) filter(where ${voters.status}='Active')`.mapWith(Number),
        abroad:
          sql<number>`count(*) filter(where ${voters.country}<>'Pakistan' and ${voters.status}<>'Deceased')`.mapWith(
            Number,
          ),
        expiring: sql<number>`count(*) filter(where ${expiring()})`.mapWith(Number),
        deceased: sql<number>`count(*) filter(where ${voters.status}='Deceased')`.mapWith(Number),
      })
      .from(voters)
      .where(isNull(voters.deletedAt)),
    db
      .select({ value: count() })
      .from(transfers)
      .innerJoin(voters, eq(voters.id, transfers.voterId))
      .where(isNull(voters.deletedAt)),
    db
      .select({ label: seats.code, value: count(voters.id) })
      .from(seats)
      .leftJoin(voters, and(eq(voters.constituencyId, seats.id), isNull(voters.deletedAt)))
      .groupBy(seats.id)
      .orderBy(desc(count(voters.id)), asc(seats.code))
      .limit(6),
    allowed(me, 'voters')
      ? db
          .select(row)
          .from(voters)
          .innerJoin(seats, eq(voters.constituencyId, seats.id))
          .where(isNull(voters.deletedAt))
          .orderBy(desc(voters.number))
          .limit(5)
      : [],
    allowed(me, 'users', 'update')
      ? db.select({ value: count() }).from(users).where(isNotNull(users.resetRequested))
      : [{ value: 0 }],
  ]);
  return { ...stats, chart, latest, transfers: moved.value, requests: requests.value };
}
