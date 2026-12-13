# Paradise VoteRoll — update and rollback

Release 1.1 • For the application owner and authorized system operators

Use a separate staging database for rehearsals. Never test a release with unrestricted copies of production voter records. Protect logs, database URLs, photos, exports, backups and all operator credentials.

## Version 1.0 to 1.1

No application database migration is required for this release. Preserve existing users, role grants and voter data. Do not run fresh provisioning. Update the lockfile and source together; install with `npm ci`. Retain all eight manual files and the Arabic typefaces, including the bold font. `bidi-js` is now a server rendering dependency. The existing Excel Export grant now also allows CSV, including authorized full-list downloads. Review that right for every role before enabling this release. Print remains separate. No new environment variable or network translation provider is needed.

Confirm that the sign-in language persists across reload and logout, the header switches the live workspace, and Report language and Guide language can be changed independently. Check Urdu directions, date ranges, optional masks, exported filenames and numerals on a synthetic record. Check that English and Urdu XLSX templates both import. CSV is export-only. Review audit entries for the correct format, language and masking flag. Reverting to 1.0 drops those UI features; it does not require removing the preference cookie, which contains no account data.

## 1. Prepare and back up

1. Record the installed source revision, lockfile, Node and PostgreSQL versions, role assignments, schema version, service configuration and verification gateway version. Review the release notes, migration SQL, data retention requirements and available disk space. Ensure access to the last known-good release.
2. Announce the change window. Drain active work, stop new registration/import jobs and pause web writes before taking the final backup. Record outstanding verification jobs. Do not blindly replay them after a restore.
3. Store secrets separately in the secret manager. Back up PostgreSQL using a custom-format dump or a managed point-in-time snapshot. The database contains account hashes, active sessions, audit events and photos. Encrypt backups and use restrictive file permissions. Excel downloads are not backups. Use a private PostgreSQL service profile or protected password file; do not put literal passwords in commands.

```bash
pg_dump -h localhost -U voteroll_owner -d voteroll -Fc -f voteroll-before-update.dump
pg_restore --list voteroll-before-update.dump
```

4. Verify the backup in a new, isolated database with external verification disabled. Use supported PostgreSQL client tools compatible with the server version. Substitute the correct host and account for a managed installation.

```bash
createdb -h localhost -U postgres --owner=voteroll_owner voteroll_restore_test
pg_restore -h localhost -U voteroll_owner -d voteroll_restore_test --no-owner --exit-on-error voteroll-before-update.dump
```

5. Reconcile counts and representative records, transfers and audit events. Maintain an encrypted copy outside the application host. Destroy test copies under your approved retention process.

## 2. Stage the new release

- Use a new release directory. Install from its lockfile with `npm ci`. Review the new `.env.example` and merge only new settings into the secret store. Do not replace `.env` with a sample file. Ensure `DATABASE_URL` targets staging during rehearsal.
- Inspect `src/db/schema.ts`. Run `npx drizzle-kit push` only for a fresh database or a reviewed, non-destructive staging change. For production use reviewed version-controlled migration SQL, with a schema owner, a backup, and a tested rollback plan. Never apply a destructive diff automatically. Use `npx drizzle-kit generate` and `npx drizzle-kit migrate` only with an established migration baseline and matching migration history. A database initially created with push needs baselining before switching to migrations.
- If no schema change is present, no schema operation is necessary. Do not re-run initial owner setup on an existing installation.
- Keep the organization’s identity connector and server-only secrets separate from client code. Confirm that callback origins, provider consent procedures and certificate validation still match the agreement.

## 3. Validation gates

From the new release directory, run these checks before activation. On Windows use the corresponding `npm.cmd` and `npx.cmd` commands if necessary.

```bash
npm run lint
npx tsx --test tests/registry.test.ts
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

Lint treats references to TypeScript APIs marked deprecated in the application, console and test sources as errors. Review upstream package notices, Node support windows, release notes and any new deprecations separately before approving a dependency change. Do not skip validation or suppress warnings to force a release.

- Confirm unauthenticated requests cannot load records. Verify login, timeout, password change, role revocation, disabled accounts and the audited denied-action path with dedicated test accounts.
- Check create, view, edit, simultaneous change protection, transfer history, deleted/restored voters, family links and photographs. Verify queued identity requests cannot be marked successful by an operator.
- Rehearse an Excel template import including duplicates, verify the exported list, then check every report in English and Urdu screen views, CSV, Excel, portrait PDF and landscape PDF. Verify the top of every PDF page, including page totals, operator and PKT timestamp. Test Unicode records, filters and multi-page reports.

## 4. Activate

1. Stop or drain the old application. Apply the reviewed production migration with the approved migration account. Ensure existing roles have only the permissions appropriate for newly added modules. New privileges should be denied unless granted.
2. Switch the service working directory or promote the staged release through your hosting provider. Restart the managed web service. On Linux restart the configured system service; on Windows restart the configured service or scheduled process. Use the production launch instructions in Installation, not a development server.
3. Check the health endpoint, sign-in, main register totals, role screens, audit trail and a known non-sensitive report. Confirm both print orientations and the availability of the in-app manuals. Review provider connection status before resuming requests.
4. Reopen access and monitor error rates, response time, resource use, access events and reconciliation totals. Record the release identifier, migration and operator. Update all four guides for changed behavior.

## 5. Roll back safely

- Pause traffic and writes. Preserve diagnostic events without copying CNICs, photos or credentials. Identify writes that occurred since cutover so the owner can reconcile them before reopening.
- For an application-only change with compatible schema, restore the previous release and its locked dependencies, configuration and build. For incompatible schema or damaged data, restore the verified backup into a separate clean database. Do not overlay a partial dump on a live system.
- In a restored database expire prior sessions before exposing it. Have the authorized database owner clear only `vr_sessions` under the change procedure. Review account and role changes since the snapshot, update revoked credentials, check permissions and verify audit continuity. Avoid resending pending provider transactions until reconciled against provider references.
- Repoint the old release to the validated database, restart, rerun the commissioning checks and reopen access only after sign-off. Document the reason, data reconciliation, backup retained and owner approval.
