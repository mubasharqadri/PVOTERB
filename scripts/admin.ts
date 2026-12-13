import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { db, pool } from '@/db';
import { roles, seats, users, sessions, audit } from '@/db/schema';
import { allGrants } from '@/lib/model';
import { passwordHash } from '@/server/password';

async function provision() {
  const reset = process.argv[2] === 'reset';
  const password = randomBytes(15).toString('base64url');
  const hash = await passwordHash(password);
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(218206)`);
    const [owner] = await tx.select().from(users).where(eq(users.username, 'admin'));
    if (reset) {
      if (!owner) throw new Error('No owner. Run without reset to initialize.');
      const [root] = await tx.select().from(roles).where(eq(roles.admin, true));
      if (!root) throw new Error('The system role is missing. Restore a backup.');
      await tx.delete(sessions).where(eq(sessions.userId, owner.id));
      await tx
        .update(users)
        .set({
          roleId: root.id,
          active: true,
          passwordHash: hash,
          failures: 0,
          lockedUntil: null,
          mustChange: true,
          resetRequested: null,
        })
        .where(eq(users.id, owner.id));
    } else {
      if (owner || (await tx.select({ id: users.id }).from(users).limit(1)).length)
        throw new Error('Already initialized. No changes made.');
      const [root] = await tx
        .insert(roles)
        .values([
          {
            name: 'Administrator',
            description: 'Full access to the workspace and security settings.',
            grants: allGrants(),
            admin: true,
          },
          {
            name: 'Registration officer',
            description: 'Manage voter records and transfer registrations.',
            grants: {
              dashboard: ['view'],
              voters: ['view', 'add', 'update'],
              transfers: ['view', 'add'],
              seats: ['view'],
              identity: ['view', 'add', 'update'],
              register: ['view', 'print'],
              expiry: ['view'],
              docs: ['view'],
            },
          },
          {
            name: 'Supervisor',
            description: 'View the register, constituency reports and audit history.',
            grants: {
              dashboard: ['view'],
              voters: ['view'],
              transfers: ['view'],
              seats: ['view'],
              summary: ['view', 'print', 'export'],
              demographics: ['view', 'print'],
              audit: ['view'],
              docs: ['view'],
            },
          },
        ])
        .returning({ id: roles.id });
      await tx
        .insert(users)
        .values({ name: 'System Administrator', username: 'admin', roleId: root.id, passwordHash: hash });
      await tx
        .insert(seats)
        .values(
          ['I', 'II', 'III'].map((s, i) => ({
            code: `NA-${46 + i}`,
            name: `Islamabad ${s}`,
            district: 'Islamabad',
            province: 'Islamabad Capital Territory',
          })),
        );
    }
    await tx
      .insert(audit)
      .values({
        actor: 'System console',
        area: 'Security',
        event: reset ? 'Owner password reset' : 'Workspace initialized',
        detail: 'admin',
      });
  });
  console.log('Private initial login — keep confidential and rotate on first use.');
  console.log(`Username: admin\nPassword: ${password}`);
}
provision()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
