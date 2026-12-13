import { randomBytes, createHash } from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { and, eq, gt, lt, ne, or, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { users, roles, sessions } from '@/db/schema';
import { type Account, allGrants } from '@/lib/model';
import { ensure, Fault, log, type Input } from './common';
import { matches, passwordHash } from './password';

const cookieName = 'vr_session';
const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9_.@-]{2,79}$/, 'Use 3–80 letters, digits, periods, @, dashes or underscores.');
export const newPassword = z
  .string()
  .min(12, 'Use at least 12 characters.')
  .max(128)
  .refine((s) => s.trim().length >= 12, 'Use at least 12 characters.');
async function cookieOptions() {
  const h = await headers();
  const secure =
    process.env.SESSION_SECURE === 'true' ||
    h.get('origin')?.startsWith('https://') === true ||
    h.get('x-forwarded-proto') === 'https';
  return {
    httpOnly: true,
    secure,
    path: '/',
    sameSite: secure ? ('none' as const) : ('lax' as const),
    partitioned: secure,
  };
}
export async function current(): Promise<Account | null> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || token.length > 100) return null;
  const [row] = await db
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      roleId: users.roleId,
      role: roles.name,
      grants: roles.grants,
      admin: roles.admin,
      mustChange: users.mustChange,
      expires: sessions.expires,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(roles, eq(users.roleId, roles.id))
    .where(and(eq(sessions.hash, digest(token)), eq(users.active, true), gt(sessions.expires, new Date())));
  return row
    ? { ...row, grants: row.admin ? allGrants() : row.grants, expires: row.expires.getTime() }
    : null;
}
// A short per-process burst limit complements persistent account locks. Only trust a proxy-set address when explicitly configured.
const bursts = new Map<string, { count: number; until: number }>();
async function limit() {
  const proxy = process.env.TRUST_PROXY === 'true';
  const key = (proxy && (await headers()).get('x-real-ip')?.slice(0, 64)) || 'global';
  const now = Date.now();
  if (bursts.size > 5000) for (const [k, v] of bursts) if (v.until < now) bursts.delete(k);
  const item = bursts.get(key);
  if (!item || item.until < now) bursts.set(key, { count: 1, until: now + 60000 });
  else {
    item.count++;
    ensure(
      item.count <= (key === 'global' ? 100 : 24),
      'Too many attempts. Wait a minute and try again.',
      429,
    );
  }
}
export async function login(p: Input) {
  await limit();
  const {
    username: loginName,
    password,
    remember,
  } = z
    .object({
      username: z.string().trim().toLowerCase().max(80),
      password: z.string().min(1).max(128),
      remember: z.boolean().default(false),
    })
    .parse(p);
  const token = randomBytes(32).toString('base64url');
  const lifetime = (remember ? 7 * 24 : 8) * 3600;
  const ok = await db.transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.username, loginName)).for('update');
    const locked = u?.lockedUntil && u.lockedUntil.getTime() > Date.now();
    if (locked) return false;
    const valid = await matches(password, u?.passwordHash);
    if (!u || !u.active || !valid) {
      if (u && u.active) {
        const n = u.failures + 1;
        await tx
          .update(users)
          .set({ failures: n >= 5 ? 0 : n, lockedUntil: n >= 5 ? new Date(Date.now() + 15 * 60000) : null })
          .where(eq(users.id, u.id));
      }
      await log(tx, u || null, 'Security', 'Sign-in failed');
      return false;
    }
    await tx
      .update(users)
      .set({ failures: 0, lockedUntil: null, lastLogin: new Date(), resetRequested: null })
      .where(eq(users.id, u.id));
    await tx.delete(sessions).where(lt(sessions.expires, new Date()));
    await tx
      .insert(sessions)
      .values({ hash: digest(token), userId: u.id, expires: new Date(Date.now() + lifetime * 1000) });
    await log(tx, u, 'Security', 'Signed in', remember ? '7-day session' : '8-hour session');
    return true;
  });
  if (!ok)
    throw new Fault(
      'Incorrect username or password, or account temporarily locked. Try again or request help.',
      400,
    );
  (await cookies()).set(cookieName, token, {
    ...(await cookieOptions()),
    ...(remember ? { maxAge: lifetime } : {}),
  });
  return { ok: true };
}
export async function forgot(p: Input) {
  await limit();
  const name = z.string().trim().toLowerCase().min(1).max(80).parse(p.username);
  await db.transaction(async (tx) => {
    const [user] = await tx
      .update(users)
      .set({ resetRequested: new Date() })
      .where(
        and(
          eq(users.username, name),
          eq(users.active, true),
          or(isNull(users.resetRequested), lt(users.resetRequested, new Date(Date.now() - 3600000))),
        ),
      )
      .returning({ id: users.id, username: users.username });
    if (user) await log(tx, null, 'Security', 'Password reset requested', user.username);
  });
  return { ok: true };
}
export async function logout(me: Account | null) {
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token)
    await db.transaction(async (tx) => {
      await tx.delete(sessions).where(eq(sessions.hash, digest(token)));
      if (me) await log(tx, me, 'Security', 'Signed out');
    });
  jar.set(cookieName, '', { ...(await cookieOptions()), maxAge: 0 });
  return { ok: true };
}
export async function changePassword(me: Account, p: Input) {
  const pass = newPassword.parse(p.password);
  const currentPassword = z.string().min(1).max(128).parse(p.current);
  ensure(pass !== currentPassword, 'The new password must be different.');
  const keep = digest((await cookies()).get(cookieName)?.value || '');
  await db.transaction(async (tx) => {
    const [u] = await tx.select().from(users).where(eq(users.id, me.id)).for('update');
    ensure(u && (await matches(currentPassword, u.passwordHash)), 'The current password is incorrect.');
    await tx
      .update(users)
      .set({ passwordHash: await passwordHash(pass), mustChange: false, resetRequested: null })
      .where(eq(users.id, me.id));
    await tx.delete(sessions).where(and(eq(sessions.userId, me.id), ne(sessions.hash, keep)));
    await log(tx, me, 'Security', 'Password changed', 'Other sessions ended');
  });
  return { ok: true };
}
