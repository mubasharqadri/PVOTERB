import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  integer,
  date,
  boolean,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import type { Grants, Family, Method } from '@/lib/model';
import { genders, statuses, outcomes } from '@/lib/model';

const id = () => uuid('id').primaryKey().defaultRandom();
const created = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const str = (name: string) => text(name).notNull().default('');
const time = (name: string) => timestamp(name, { withTimezone: true });

export const roles = pgTable('vr_roles', {
  id: id(),
  name: text('name').notNull().unique(),
  description: str('description'),
  admin: boolean('admin').notNull().default(false),
  grants: jsonb('grants').$type<Grants>().notNull(),
  createdAt: created(),
});
export const users = pgTable('vr_users', {
  id: id(),
  name: text('name').notNull(),
  username: text('username').unique().notNull(),
  roleId: uuid('role_id')
    .notNull()
    .references(() => roles.id, { onDelete: 'restrict' }),
  passwordHash: text('password_hash').notNull(),
  active: boolean('active').notNull().default(true),
  mustChange: boolean('must_change').notNull().default(false),
  failures: integer('failures').notNull().default(0),
  lockedUntil: time('locked_until'),
  resetRequested: time('reset_requested'),
  lastLogin: time('last_login'),
  createdAt: created(),
});
export const sessions = pgTable(
  'vr_sessions',
  {
    hash: text('hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expires: time('expires').notNull(),
    createdAt: created(),
  },
  (t) => [index('vr_sessions_user').on(t.userId), index('vr_sessions_expires').on(t.expires)],
);
export const seats = pgTable('vr_constituencies', {
  id: id(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  district: text('district').notNull(),
  province: text('province').notNull(),
  createdAt: created(),
});
export const voters = pgTable(
  'vr_voters',
  {
    id: id(),
    number: integer('number').generatedAlwaysAsIdentity().unique(),
    version: integer('version').notNull().default(1),
    name: text('name').notNull(),
    fatherName: str('father_name'),
    cnic: text('cnic').notNull().unique(),
    issueDate: str('issue_date'),
    expiryDate: str('expiry_date'),
    lifetime: boolean('lifetime').notNull().default(false),
    ntn: str('ntn'),
    dob: date('dob').notNull(),
    gender: text('gender', { enum: genders }).notNull(),
    mobile: str('mobile'),
    education: str('education'),
    occupation: str('occupation'),
    business: str('business'),
    disability: str('disability'),
    photo: str('photo'),
    house: str('house'),
    street: str('street'),
    permanentAddress: str('permanent_address'),
    currentAddress: str('current_address'),
    city: str('city'),
    country: text('country').notNull().default('Pakistan'),
    constituencyId: uuid('constituency_id')
      .notNull()
      .references(() => seats.id, { onDelete: 'restrict' }),
    status: text('status', { enum: statuses }).notNull(),
    memberSince: date('member_since').notNull(),
    deathDate: str('death_date'),
    family: jsonb('family').$type<Family[]>().notNull().default([]),
    notes: str('notes'),
    createdAt: created(),
    updatedAt: time('updated_at').notNull().defaultNow(),
    deletedAt: time('deleted_at'),
  },
  (t) => [
    index('vr_voters_seat').on(t.constituencyId),
    index('vr_voters_status').on(t.status),
    index('vr_voters_date').on(t.memberSince),
    index('vr_voters_expiry').on(t.expiryDate),
  ],
);
export const transfers = pgTable(
  'vr_transfers',
  {
    id: id(),
    voterId: uuid('voter_id')
      .notNull()
      .references(() => voters.id),
    fromId: uuid('from_id')
      .notNull()
      .references(() => seats.id),
    toId: uuid('to_id')
      .notNull()
      .references(() => seats.id),
    from: text('from_code').notNull(),
    to: text('to_code').notNull(),
    date: date('transfer_date').notNull(),
    reference: str('reference'),
    note: str('note'),
    by: text('by').notNull(),
    createdAt: created(),
  },
  (t) => [index('vr_transfer_voter').on(t.voterId), index('vr_transfer_date').on(t.date)],
);
export const verifications = pgTable(
  'vr_verifications',
  {
    id: id(),
    voterId: uuid('voter_id')
      .notNull()
      .references(() => voters.id),
    method: text('method').$type<Method>().notNull(),
    state: text('state', { enum: outcomes }).notNull().default('Queued'),
    by: text('by').notNull(),
    consent: time('consent').notNull(),
    reference: str('reference'),
    actionUrl: str('action_url'),
    createdAt: created(),
    checkedAt: time('checked_at'),
  },
  (t) => [
    index('vr_verify_voter').on(t.voterId),
    uniqueIndex('vr_check_open')
      .on(t.voterId, t.method)
      .where(sql`${t.state} in ('Queued','Pending')`),
  ],
);
export const audit = pgTable(
  'vr_audit',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    actorId: uuid('actor_id'),
    actor: text('actor').notNull(),
    area: text('area').notNull(),
    event: text('event').notNull(),
    detail: str('detail'),
    createdAt: created(),
  },
  (t) => [index('vr_audit_created').on(t.createdAt), index('vr_audit_area').on(t.area)],
);
