import { count, eq, asc, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db';
import { roles, users, sessions } from '@/db/schema';
import { type Account, type Grants, actions, areas, allowed, allGrants, available } from '@/lib/model';
import { type Input, ensure, id, log, need, text, title } from './common';
import { username, newPassword } from './session';
import { passwordHash } from './password';

function canManage(me: Account, role: { admin: boolean; grants: Grants }) {
  return (
    me.admin ||
    (!role.admin && areas.every((a) => !role.grants[a]?.some((action) => !allowed(me, a, action))))
  );
}
function checkRole(me: Account, role: { admin: boolean; grants: Grants }) {
  ensure(canManage(me, role), 'You cannot manage or assign permissions beyond your own role.', 403);
}
export async function operators(me: Account) {
  need(me, 'users');
  const list = await db
    .select({
      id: users.id,
      username: users.username,
      name: users.name,
      roleId: users.roleId,
      role: roles.name,
      admin: roles.admin,
      active: users.active,
      lastLogin: users.lastLogin,
      lockedUntil: users.lockedUntil,
      resetRequested: users.resetRequested,
      mustChange: users.mustChange,
    })
    .from(users)
    .innerJoin(roles, eq(users.roleId, roles.id))
    .orderBy(asc(users.name));
  const options = (await db.select().from(roles).orderBy(roles.name))
    .filter((r) => canManage(me, r))
    .map((r) => ({ id: r.id, name: r.name }));
  return {
    list: list.map((u) => ({
      ...u,
      lockedUntil: u.lockedUntil && u.lockedUntil.getTime() > Date.now() ? u.lockedUntil : null,
    })),
    options,
  };
}
export async function userAction(me: Account, p: Input, remove = false) {
  const key = p.id || remove ? id.parse(p.id) : null;
  need(me, 'users', remove ? 'delete' : key ? 'update' : 'add');
  ensure(key !== me.id, 'Use your profile to change your own password.');
  return db.transaction(async (tx) => {
    const [old] = key ? await tx.select().from(users).where(eq(users.id, key)).for('update') : [];
    if (key) {
      ensure(old, 'User not found.', 404);
      ensure(
        old.username !== 'admin',
        'The owner account is protected. Use the private admin console to recover it.',
        403,
      );
      const [existing] = await tx.select().from(roles).where(eq(roles.id, old.roleId)).for('share');
      checkRole(me, existing);
    }
    if (remove && key && old) {
      await tx.delete(users).where(eq(users.id, key));
      await log(tx, me, 'Users', 'Deleted user', old.username);
      return { ok: true };
    }
    const data = z.object({ username, name: title(100), roleId: id, active: z.boolean() }).parse(p);
    ensure(
      data.username !== 'admin' && (!old || data.username === old.username),
      'Username is reserved or cannot be changed.',
    );
    const [r] = await tx.select().from(roles).where(eq(roles.id, data.roleId)).for('share');
    ensure(r, 'Choose an existing role.');
    checkRole(me, r);
    const pass = p.password || !old ? await passwordHash(newPassword.parse(p.password)) : undefined;
    if (key && old) {
      await tx
        .update(users)
        .set({
          ...data,
          failures: 0,
          lockedUntil: null,
          ...(pass ? { passwordHash: pass, mustChange: true, resetRequested: null } : {}),
        })
        .where(eq(users.id, key));
      await tx.delete(sessions).where(eq(sessions.userId, key));
    } else {
      ensure(pass, 'An initial password is required.');
      await tx.insert(users).values({ ...data, passwordHash: pass, mustChange: true });
    }
    await log(
      tx,
      me,
      'Users',
      old ? 'Updated user' : 'Created user',
      `${data.username} · ${r.name} · ${data.active ? 'Enabled' : 'Disabled'}${pass ? ' · Temporary password set' : ''}`,
    );
    return { ok: true };
  });
}
export async function roleList(me: Account) {
  need(me, 'roles');
  const all = await db
    .select({
      id: roles.id,
      name: roles.name,
      description: roles.description,
      admin: roles.admin,
      grants: roles.grants,
      count: count(users.id),
    })
    .from(roles)
    .leftJoin(users, eq(users.roleId, roles.id))
    .groupBy(roles.id)
    .orderBy(roles.name);
  return all.map((r) => ({
    ...r,
    grants: r.admin ? allGrants() : r.grants,
    manageable: !r.admin && me.roleId !== r.id && canManage(me, r),
  }));
}
export async function roleAction(me: Account, p: Input, remove = false) {
  const key = p.id || remove ? id.parse(p.id) : null;
  need(me, 'roles', remove ? 'delete' : key ? 'update' : 'add');
  return db.transaction(async (tx) => {
    const [old] = key ? await tx.select().from(roles).where(eq(roles.id, key)).for('update') : [];
    if (key) {
      ensure(old, 'Role not found.', 404);
      ensure(!old.admin && key !== me.roleId, 'System roles and your own role are protected.', 403);
      checkRole(me, old);
    }
    if (remove && old) {
      await tx.delete(roles).where(eq(roles.id, old.id));
      await log(tx, me, 'Roles', 'Deleted role', old.name);
      return { ok: true };
    }
    const data = z
      .object({
        name: title(60),
        description: text(220),
        grants: z.record(z.string(), z.array(z.enum(actions))),
      })
      .parse(p);
    const grants: Grants = {};
    for (const key of areas) {
      const requested = data.grants[key] || [];
      const values = available(key).filter((a) => requested.includes(a));
      if (values.length) {
        ensure(values.includes('view'), 'View access is required for other permissions.');
        if (values.includes('import')) ensure(values.includes('add'), 'Import requires Add access.');
        grants[key] = values;
      }
    }
    ensure(Object.keys(grants).length, 'Choose at least one menu or report.');
    checkRole(me, { admin: false, grants });
    if (key) {
      await tx
        .update(roles)
        .set({ ...data, grants })
        .where(eq(roles.id, key));
      await tx
        .delete(sessions)
        .where(
          inArray(sessions.userId, tx.select({ userId: users.id }).from(users).where(eq(users.roleId, key))),
        );
    } else await tx.insert(roles).values({ ...data, grants });
    const changed = areas.filter((a) => JSON.stringify(old?.grants[a]) !== JSON.stringify(grants[a]));
    await log(
      tx,
      me,
      'Roles',
      key ? 'Updated role' : 'Created role',
      `${data.name} · ${changed.join(', ') || 'Role details'}`,
    );
    return { ok: true };
  });
}
