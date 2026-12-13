import { and, count, desc, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { verifications, voters } from '@/db/schema';
import { type Account, allowed, methods, outcomes, refNo } from '@/lib/model';
import { compareVersion, ensure, Fault, id, type Input, log, need, page, pageFields, text } from './common';
import { checkFields, search } from './register';

// This is the contract for an organization's approved bridge, not a public NADRA endpoint.
function config() {
  const url = process.env.VOTEROLL_VERIFY_URL;
  const key = process.env.VOTEROLL_VERIFY_KEY;
  if (!url || !key || !URL.canParse(url) || new URL(url).protocol !== 'https:') return null;
  return { url, key };
}
export async function checkList(me: Account, p: Input) {
  need(me, 'identity');
  const f = pageFields.extend({ state: z.enum([...outcomes, '']).default('') }).parse(p);
  const where = and(
    isNull(voters.deletedAt),
    search(f.q),
    f.state ? eq(verifications.state, f.state) : undefined,
  );
  const [[{ total }], items] = await Promise.all([
    db
      .select({ total: count() })
      .from(verifications)
      .innerJoin(voters, eq(voters.id, verifications.voterId))
      .where(where),
    db
      .select(checkFields)
      .from(verifications)
      .innerJoin(voters, eq(voters.id, verifications.voterId))
      .where(where)
      .orderBy(desc(verifications.createdAt))
      .limit(f.size)
      .offset((f.page - 1) * f.size),
  ]);
  await log(db, me, 'Verification', 'Viewed verification queue');
  return {
    ...page(
      f,
      total,
      items.map((c) => ({ ...c, actionUrl: allowed(me, 'identity', 'update') ? c.actionUrl : '' })),
    ),
    connected: !!config(),
  };
}
export async function queueCheck(me: Account, p: Input) {
  need(me, 'identity', 'add');
  const data = z
    .object({
      voterId: id,
      method: z.enum(['cnic', 'face', 'thumb']),
      consent: z.literal(true, { error: 'Record consent before requesting verification.' }),
    })
    .parse(p);
  return db.transaction(async (tx) => {
    const [v] = await tx
      .select({ id: voters.id, version: voters.version, number: voters.number, status: voters.status })
      .from(voters)
      .where(and(eq(voters.id, data.voterId), isNull(voters.deletedAt)))
      .for('update');
    ensure(v && v.status !== 'Deceased', 'Select an eligible voter.');
    compareVersion(p.version, v.version);
    const [check] = await tx
      .insert(verifications)
      .values({ ...data, consent: new Date(), by: me.username })
      .returning({ id: verifications.id });
    await log(
      tx,
      me,
      'Verification',
      'Consent recorded',
      `${refNo(v.number)} · ${methods[data.method]} · queued`,
    );
    return { id: check.id, connected: !!config() };
  });
}
const outcome = z.object({
  state: z.enum(['Pending', 'Verified', 'Failed']),
  reference: text(100).min(1),
  actionUrl: z.string().max(1500).optional(),
});
export async function progressCheck(me: Account, p: Input) {
  need(me, 'identity', 'update');
  const key = id.parse(p.id);
  const [item] = await db
    .select({ r: verifications, cnic: voters.cnic, number: voters.number })
    .from(verifications)
    .innerJoin(voters, eq(voters.id, verifications.voterId))
    .where(and(eq(verifications.id, key), isNull(voters.deletedAt)));
  ensure(item, 'Verification not found.', 404);
  const job = item.r;
  ensure(
    job.state === 'Queued' || job.state === 'Pending',
    'Request is already closed. Refresh the queue.',
    409,
  );
  let state: 'Cancelled' | 'Pending' | 'Verified' | 'Failed' = 'Cancelled';
  let actionUrl = '',
    reference = job.reference;
  if (!p.cancel) {
    const gateway = config();
    ensure(gateway, 'An authorized verification gateway has not been configured.', 503);
    ensure(
      Date.now() - job.consent.getTime() < 24 * 3600000,
      'Consent is over 24 hours old. Cancel this request and obtain fresh consent.',
    );
    try {
      const response = await fetch(gateway.url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${gateway.key}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': job.id,
        },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          requestId: job.id,
          method: job.method,
          ...(job.state === 'Queued'
            ? { operation: 'start', cnic: item.cnic, consentedAt: job.consent.toISOString() }
            : { operation: 'status', reference: job.reference }),
        }),
      });
      if (!response.ok) throw new Error();
      const result = outcome.parse(await response.json());
      if (job.reference && result.reference !== job.reference) throw new Error();
      state = result.state;
      reference = result.reference;
      if (state === 'Pending') {
        actionUrl = result.actionUrl || job.actionUrl;
        if (actionUrl) {
          const u = new URL(actionUrl);
          if (
            u.protocol !== 'https:' ||
            u.username ||
            u.password ||
            ![new URL(gateway.url).origin, process.env.VOTEROLL_PORTAL_ORIGIN].includes(u.origin)
          )
            throw new Error();
        }
      }
    } catch {
      await log(db, me, 'Verification', 'Gateway unavailable', refNo(item.number));
      throw new Fault(
        'The provider could not confirm a result. This record has not been verified. Try again later.',
        502,
      );
    }
  }
  const next = state;
  return db.transaction(async (tx) => {
    const [saved] = await tx
      .update(verifications)
      .set({ state: next, actionUrl, reference, checkedAt: new Date() })
      .where(and(eq(verifications.id, key), eq(verifications.state, job.state)))
      .returning({ id: verifications.id });
    ensure(saved, 'The request changed. Refresh the verification queue.', 409);
    await log(
      tx,
      me,
      'Verification',
      `Request ${next.toLowerCase()}`,
      `${refNo(item.number)} · ${methods[job.method]}`,
    );
    return { state: next };
  });
}
