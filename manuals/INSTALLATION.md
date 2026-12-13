# Paradise VoteRoll — installation

Release 1.1 • Web, Windows and Linux • Administrator guide

Paradise VoteRoll is a server-hosted web application. You install the server once. Authorized staff use a current browser on Windows, Linux, macOS or mobile. It is not a standalone Windows executable or an offline database. No Excel installation is required on the server.

## Bilingual release

The English and Urdu interfaces, eight manual files and both PDF typefaces are included. No online translation service, language pack or external font host is needed. Keep the project’s `manuals/*.md` and server font dependencies in deployed bundles. Use UTF-8 for source files and PostgreSQL. Review the release checks in Update guide before upgrading an existing database; no schema change is needed from 1.0 to 1.1.

## 1. Prerequisites

- Use a maintained Node.js LTS release (Node 22.23 or 24 LTS), npm, PostgreSQL 16 or later, a UTF-8 database, and this complete source directory including the lockfile, public assets and manuals.
- Use a private test environment first. Keep the server and database on controlled infrastructure, time-synchronized and encrypted at rest. Obtain the necessary authorization for voter data before importing any real records. This software is not an official electoral authority or an identity provider.
- Use a supported browser with cookies, JavaScript and PDF viewing enabled. Use HTTPS outside localhost. Allow PDF pop-ups from your own site if using Print.
- Plan for the database, resized photos and private backup copies. Place a size and rate limit at the network edge. Use a separate database per deployment. A static HTML host alone cannot run this app.

## 2. Set up PostgreSQL

Use a dedicated database owner for schema setup. Follow one of the paths below, then complete the common steps in section 3. If your host supplies a managed database, obtain its private connection URL and CA configuration instead of creating a local database.

### Windows server or workstation

1. Install Node.js LTS and PostgreSQL with the PostgreSQL command-line tools. Add the PostgreSQL bin directory to PATH. Open a fresh PowerShell session. Check the versions.

```powershell
node --version
npm.cmd --version
psql --version
```

2. Use the PostgreSQL installer’s administrator account to create a dedicated non-superuser. The tools prompt for credentials. Use a unique password, not an example password.

```powershell
createuser -h localhost -U postgres --pwprompt voteroll_owner
createdb -h localhost -U postgres --owner=voteroll_owner --encoding=UTF8 voteroll
```

3. Unpack the application into a private directory, for example `C:\Apps\ParadiseVoteRoll`. Open PowerShell there. Run `Copy-Item .env.example .env` only for a new install, then edit `.env` with a private text editor. Use `npm.cmd` and `npx.cmd` in the common steps if PowerShell blocks script shims. Restrict directory permissions to the administrator and service identity.

### Linux server or workstation

1. Install a maintained Node.js LTS distribution and npm. On a supported Debian or Ubuntu release with PostgreSQL 16+ available, install the database and client:

```bash
sudo apt-get update
sudo apt-get install postgresql postgresql-client
sudo systemctl enable --now postgresql
node --version
npm --version
psql --version
```

2. Create a dedicated database and owner. Choose a strong unique password when prompted.

```bash
sudo -u postgres createuser --pwprompt voteroll_owner
sudo -u postgres createdb --owner=voteroll_owner --encoding=UTF8 voteroll
```

3. Unpack the source under a dedicated unprivileged account, for example `/srv/paradise-voteroll`. From the project directory run `cp .env.example .env` for a new install only, then `chmod 600 .env`. Edit it privately. Do not run the web process as root. Keep the database bound to a private interface.

### Hosted web installation

1. Choose a host with a persistent Node.js runtime, native Node dependencies and private PostgreSQL in an approved jurisdiction. Create separate test and production projects. A static export or edge-only runtime does not support this build.
2. Upload the source or connect a private repository. Do not upload `node_modules`, `.next`, password files, local databases, exports or backups. Keep the project root as the service working directory. Set secrets with the host’s environment manager, not in the repository. Do not create a public setup endpoint.
3. Use the host’s private release console for the common schema and administrator steps. Build with `npm ci` then `npm run build`. Start with `npm run start` using the host’s assigned PORT. The health path is `/api/health`. It only tests database connectivity, not correct schema or authorization. Keep the service private until the owner has been provisioned.
4. Configure a domain and trusted TLS certificate. Disable caching of `/` and `/api/*` at the proxy. Preserve cookies, request origin, forwarded protocol and same-origin request headers. Use a JSON request limit of about 5 MB at the gateway and size process memory for reports. Restrict access to staff networks or a managed access gateway. Never publish the database port. If a proxy sets `X-Real-IP`, overwrite, do not append to, client-supplied values.

## 3. Environment and application setup

1. Set `DATABASE_URL` in `.env` at the project root or the runtime secret store. The pattern is `postgresql://voteroll_owner:URL_ENCODED_PASSWORD@127.0.0.1:5432/voteroll`. Replace all placeholders, percent-encode reserved characters in passwords, and require verified TLS for remote PostgreSQL. Drizzle, the console and the web app must point to the same database. Use the process environment for deployments; `.env.local` alone is not loaded by the CLI tools.
2. For an HTTPS deployment set `SESSION_SECURE=true`. For a direct HTTP localhost test use `false`. Only set `TRUST_PROXY=true` behind a trusted proxy that replaces `X-Real-IP`. Leave verification variables empty until formally onboarded. Never prefix private variables with `NEXT_PUBLIC_`.
3. Install locked dependencies from the project root. Apply the schema once to a new, empty database. Confirm that the target is the new database before approving changes. Do not use automatic force flags on populated databases.

```bash
npm ci
npx drizzle-kit push
npx tsx scripts/admin.ts
```

4. The final command initializes the protected `admin` user, Administrator, Registration officer and Supervisor roles, plus editable Islamabad entries NA-46 to NA-48. There are no sample voters. Verify the entries against current official constituency data before use. The console prints a newly generated password once. Use a private console without retained logs, store the password in a secure vault and change it in the application after sign-in. There is no shared factory password. Do not run provisioning in build logs or on every boot. Re-running it against an initialized database will refuse to overwrite accounts.
5. Run checks and create an optimized build. Keep development tools available during the build.

```bash
npm run lint
npx tsx --test tests/registry.test.ts
npx next typegen
npm exec tsc -- --noEmit --pretty false
npm run build
```

6. On a local server, run the production build bound to loopback:

```bash
npm run start -- --hostname 127.0.0.1 --port 3000
```

Open `http://127.0.0.1:3000` for local testing. Use a production process manager or OS service to run the same start command after reboot, using the project working directory and restricted service account. For web access place a TLS reverse proxy in front of the loopback service. On a managed web host use the assigned port and host binding instead. Do not expose the development server.

## 4. Commissioning checklist

- Check `/api/health` for `ok: true` and confirm `/` initially shows only sign-in. Sign in as the owner and change the password. Assign named staff accounts with minimum rights; do not share the owner login.
- Configure constituencies and review all role and report permissions. Test registration, transfer, Excel import, A4 PDF and audit visibility using authorized synthetic records in a test database. Confirm a restricted account cannot export or edit records. Check both print orientations and page totals.
- Create and test an encrypted backup. Configure a retention schedule, separate audit storage, recovery contacts, protected printer access and a secure disposal policy. In production use separate schema-owner and runtime accounts; see Technical reference.
- Live NADRA CNIC, face and thumb results need the institution’s approved provider agreement, consent procedure, compatible provider reader and HTTPS bridge. See Technical reference. This software does not obtain government credentials or independently authenticate biometric samples.

- Select اردو at sign-in. Confirm the dashboard and navigation read from the right, then switch back to English. The interface preference uses a non-sensitive `vr_language` cookie. Allow first-party cookies. Use Report language to select the output independently and Guide language to open either edition of a manual.
- Test both template languages in staging. Confirm that the Urdu CSV opens as UTF-8, the XLSX sheet is right-to-left and PDF labels, dates, page numbers and names render correctly. Verify that Print and Export grants remain independent. Masking is optional and is not an access-control mechanism.

## 5. Recovery and troubleshooting

- Staff account: use Forgot password on the login page. An administrator verifies the person separately and assigns a temporary password under Users. No password or code is sent automatically.
- Owner recovery: an authorized infrastructure operator can run `npx tsx scripts/admin.ts reset` in the private release console with the correct database configured. This invalidates owner sessions, unlocks the owner and generates a new single-use initial password that must be changed on sign-in. It records an audit event. Protect console logs.
- If login cannot persist, open the app on its own domain, verify cookies, HTTPS and proxy protocol configuration, and check that setup used the same database. A temporary lock clears in 15 minutes or when an administrator saves the account. Check clocks on the server and client.
- If a report fails, reduce the result set, check process memory and confirm server font packages and manuals are deployed. If no print dialog opens, use PDF and print the downloaded file from a PDF viewer. Do not print the web page.
- If initialization fails, stop and inspect configuration and role permissions before retrying. Do not delete or reinitialize a populated database. See the Update guide before upgrading.
