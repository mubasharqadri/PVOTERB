import { db } from '@/db';
import { audit } from '@/db/schema';
import { allowed, today, type Action, type Area, type Account } from '@/lib/model';
import { z } from 'zod';

export type Input = Record<string, unknown>;
export class Fault extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export function ensure(value: unknown, message: string, status = 400): asserts value {
  if (!value) throw new Fault(message, status);
}
export function need(me: Account, area: Area, action: Action = 'view') {
  ensure(allowed(me, area, action), 'Your role does not allow this action.', 403);
}
export type Exec = Pick<typeof db, 'insert' | 'select'>;
export async function log(
  ex: Exec,
  me: Pick<Account, 'id' | 'username'> | null,
  area: string,
  event: string,
  detail = '',
) {
  await ex
    .insert(audit)
    .values({
      actorId: me?.id,
      actor: me?.username || 'Unauthenticated',
      area,
      event,
      detail: detail.slice(0, 500),
    });
}
export const id = z.uuid({ error: 'Choose a valid record.' });
export const text = (limit = 120) =>
  z
    .string()
    .trim()
    .max(limit)
    .refine((s) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(s), 'Unexpected control character.');
export const title = (limit = 120) => text(limit).min(1, 'This field is required.');
export const date = z.iso
  .date({ error: 'Use a valid date in YYYY-MM-DD format.' })
  .refine((s) => s >= '1900-01-01', 'Enter a date after 1899.');
export const past = date.refine((s) => s <= today(), 'This date cannot be in the future.');
export const pageFields = z.object({
  page: z.int().min(1).max(1000000).default(1),
  size: z.int().min(1).max(100).default(12),
  q: text(120).default(''),
});
export function page<T>(input: { page: number; size: number }, total: number, rows: T[]) {
  return { total, rows, size: input.size, page: input.page };
}
export function like(s: string) {
  return `%${s.replace(/[\\%_]/g, '\\$&')}%`;
}
export function compareVersion(given: unknown, stored: number) {
  ensure(
    given === stored,
    'This record changed in another session. Reopen it to see the latest version.',
    409,
  );
}
export function packet(bytes: Uint8Array, name: string, type: string) {
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Disposition': `attachment; filename="${name}"`,
      'Content-Type': type,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
