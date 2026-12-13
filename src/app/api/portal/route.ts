import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { db } from '@/db';
import { type Account, type DocKey, documents, reportKeys, allowed } from '@/lib/model';
import { type Input, ensure, Fault, log, need } from '@/server/common';
import { current, changePassword, forgot, login, logout } from '@/server/session';
import { roleAction, roleList, userAction, operators } from '@/server/admin';
import {
  dashboard,
  listVoters,
  listTransfers,
  pickVoter,
  profile,
  removeVoter,
  saveVoter,
  seatAction,
  seatList,
  transfer,
} from '@/server/register';
import { checkList, progressCheck, queueCheck } from '@/server/identity';
import { auditList, report } from '@/server/reports';
import { exportList, importList } from '@/server/exchange';

export const runtime = 'nodejs';
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } });
async function act(me: Account, op: string, p: Input) {
  if (op === 'changePassword') return changePassword(me, p);
  if (op === 'session') return me;
  ensure(!me.mustChange, 'Set a new password before continuing.', 403);
  switch (op) {
    case 'dashboard':
      return dashboard(me);
    case 'seats':
      return seatList(me);
    case 'seatOptions':
      ensure(
        allowed(me, 'voters') ||
          allowed(me, 'transfers') ||
          allowed(me, 'seats') ||
          reportKeys.some((key) => allowed(me, key)),
        'No constituency access.',
        403,
      );
      return seatList(me, true);
    case 'saveSeat':
      return seatAction(me, p);
    case 'deleteSeat':
      return seatAction(me, p, true);
    case 'voters':
      return listVoters(me, p);
    case 'lookup':
      return pickVoter(me, p);
    case 'profile':
      return profile(me, p);
    case 'saveVoter':
      return saveVoter(me, p);
    case 'deleteVoter':
      return removeVoter(me, p);
    case 'transfers':
      return listTransfers(me, p);
    case 'transfer':
      return transfer(me, p);
    case 'verification':
      return checkList(me, p);
    case 'queueCheck':
      return queueCheck(me, p);
    case 'progressCheck':
      return progressCheck(me, p);
    case 'report':
      return report(me, p);
    case 'audit':
      return auditList(me, p);
    case 'exportList':
      return exportList(me, p, false);
    case 'template':
      return exportList(me, p, true);
    case 'import':
      return importList(me, p);
    case 'users':
      return operators(me);
    case 'saveUser':
      return userAction(me, p);
    case 'deleteUser':
      return userAction(me, p, true);
    case 'roles':
      return roleList(me);
    case 'saveRole':
      return roleAction(me, p);
    case 'deleteRole':
      return roleAction(me, p, true);
    case 'manual': {
      need(me, 'docs');
      const key = z.enum(Object.keys(documents) as [DocKey, ...DocKey[]]).parse(p.key);
      const locale = z.enum(['en', 'ur']).default('en').parse(p.locale);
      const content = await readFile(
        path.join(process.cwd(), 'manuals', `${key}${locale === 'ur' ? '.ur' : ''}.md`),
        'utf8',
      );
      return { content };
    }
    default:
      throw new Fault('Unknown action.', 404);
  }
}
export async function POST(req: Request) {
  let account: Account | null = null,
    operation = '';
  try {
    ensure(
      req.headers.get('x-voteroll') === '1' &&
        req.headers.get('content-type')?.startsWith('application/json'),
      'Use the Paradise VoteRoll application.',
      403,
    );
    ensure(
      !['cross-site', 'same-site'].includes(req.headers.get('sec-fetch-site') || ''),
      'Cross-origin requests are not allowed.',
      403,
    );
    ensure(Number(req.headers.get('content-length') || 0) < 4600000, 'Upload is too large.', 413);
    const body = z.record(z.string(), z.unknown()).parse(await req.json());
    operation = z
      .string()
      .regex(/^[a-zA-Z]{1,24}$/)
      .parse(body.op);
    if (operation === 'login') return json(await login(body));
    if (operation === 'forgot') return json(await forgot(body));
    account = await current();
    if (operation === 'logout') return json(await logout(account));
    ensure(account, 'Your session has ended. Sign in again.', 401);
    const value = await act(account, operation, body);
    return value instanceof Response ? value : json(value);
  } catch (e) {
    if (e instanceof Fault) {
      if (e.status === 403 && account) await log(db, account, 'Security', 'Access denied', operation);
      return json({ error: e.message }, e.status);
    }
    if (e instanceof z.ZodError) {
      const issue = e.issues[0];
      return json({ error: `${issue.path.length ? issue.path.join('.') + ': ' : ''}${issue.message}` }, 400);
    }
    if (e instanceof SyntaxError) return json({ error: 'Check your data and try again.' }, 400);
    const cause = (e instanceof Error ? e.cause : null) as { code?: string; constraint?: string } | null;
    if (cause?.code === '23505') {
      const key = cause.constraint || '';
      const msg = key.includes('cnic')
        ? 'This CNIC is already registered. Check the deleted list as well.'
        : key.includes('check_open')
          ? 'There is already an open request for this method.'
          : 'That username, name or code is already in use.';
      return json({ error: msg }, 409);
    }
    if (cause?.code === '23503')
      return json(
        {
          error:
            'A linked record is missing or in use. Check existing assignments, deleted records and transfer history.',
        },
        409,
      );
    console.error(
      'VoteRoll request failure',
      operation,
      cause?.code || (e instanceof Error ? e.name : 'Error'),
    );
    return json({ error: 'The operation could not be completed. Please try again.' }, 500);
  }
}
