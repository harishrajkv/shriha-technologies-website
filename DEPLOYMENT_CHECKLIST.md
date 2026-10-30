# Production deployment readiness

**Current decision: NOT READY FOR PRODUCTION.** This is a preparation checklist, not authorization to provision services, run migrations, change DNS, send mail, or deploy.

## Application and hosting

- [ ] Select an approved hosting provider and confirm it supports the application's Next.js Node.js runtime and Prisma PostgreSQL adapter.
- [ ] Confirm the hosting region, business data-residency requirements, PostgreSQL connection limits, pooling mode, and TLS configuration.
- [ ] Configure separate development, staging, and production environments and secret stores. Never copy a local `.env` file into a deployment artifact.
- [ ] Set the canonical HTTPS origin in `BETTER_AUTH_URL` and review trusted-origin/cookie behavior behind the hosting proxy.
- [ ] Confirm the host serves server-only code and credentials only from the server runtime; do not enable edge deployment without reviewing the `pg` adapter compatibility.
- [ ] Configure custom-domain and DNS changes only after the owner approves the target records and rollout window.

## Environment variables

Set values only in the hosting platform's secret manager. This checklist intentionally contains names and purposes, not values.

| Variable | Production requirement |
|---|---|
| `BETTER_AUTH_SECRET` | Unique high-entropy secret, minimum 32 characters; never reuse development value. |
| `BETTER_AUTH_URL` | Exact canonical HTTPS origin for the deployed application. |
| `DATABASE_URL` | Runtime connection to the approved production database, using the provider's recommended pooler where applicable. |
| `DIRECT_URL` | Direct migration connection to the same approved production branch/database. Verify branch identity independently before any migration operation. |
| `MICROSOFT_TENANT_ID` | Required only for the owner-approved Graph mail integration. |
| `MICROSOFT_CLIENT_ID` | Required only for the owner-approved Graph mail integration. |
| `MICROSOFT_CLIENT_SECRET` | Server-only secret; rotate through the approved identity process and never log it. |
| `MICROSOFT_MAILBOX` | Approved sender mailbox; the existing development configuration uses the support mailbox, but production sending still requires explicit approval. |
| `INITIAL_ADMIN_EMAILS` | Configure only for an explicitly approved administrator bootstrap; remove or lock down after bootstrap according to the reviewed operating procedure. |
| `ODOO_BASE_URL`, `ODOO_DATABASE`, `ODOO_USERNAME`, `ODOO_API_KEY` | Leave unset until the Odoo version, test instance, system-of-record mapping, least-privilege identity, and synchronization design are approved. |

## Data, migrations, backup, and recovery

- [x] Follow [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md) for private source backup and restore; verify repository privacy and the pushed commit before relying on GitHub as a backup.
- [ ] Obtain explicit approval before any production database read/write, migration, bootstrap, data import, or destructive operation.
- [ ] Review every migration's SQL and data-preservation properties; verify `DATABASE_URL` and `DIRECT_URL` target the intended environment without printing connection strings.
- [x] After explicit approval, applied `20261030140000_add_admin_two_factor` only to the verified original development branch; production and backup branches remain untouched.
- [x] After explicit approval, applied `20261030163000_add_organization_tenancy` only to the verified original development branch; migration status and aggregate membership/backfill checks passed. Production and backup branches remain untouched.
- [ ] Take a provider-supported backup/restore point before an approved production migration.
- [ ] Test restore into an isolated recovery target and document recovery point/time objectives; do not test restoration by overwriting production.
- [ ] Apply reviewed migrations through a controlled release process only after approval. The development migration history does not itself authorize production deployment.
- [ ] Define rollback behavior for both application code and schema changes before release.

## Security, privacy, and operations

- [x] Configure baseline `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy` headers; verified on an isolated production preview.
- [ ] Review and configure Content Security Policy and HSTS after confirming the hosting provider, required asset sources, canonical domain, and whether every subdomain supports HTTPS.
- [ ] Complete administrator MFA rollout before production use. TOTP enrollment, recovery-code handling, sign-in challenge, and server-side admin enforcement are implemented, and the migration is applied to development. Authenticated enrollment/challenge/recovery tests and production rollout remain pending.
- [x] Record authentication session creation/deletion using the existing audit table and revoke existing sessions after password reset; audit write failures are logged without failing authentication. Authenticated runtime coverage remains pending.
- [ ] Run authenticated organization membership and cross-organization denial tests for every implemented data path. File authorization remains pending until secure storage is implemented.
- [ ] Configure trusted proxy/edge rate limits for anonymous traffic and verify abuse controls for authentication and public forms. Custom portal mutation APIs already have account-scoped database rate limits.
- [ ] Select and approve private object storage before enabling uploads; define file limits, accepted types, malware scanning, retention, access logging, and deletion behavior.
- [ ] Approve the privacy/cookie/terms draft content, consent behavior, data retention, account export/deletion, and incident-response procedures with qualified reviewers before removing draft notices or enabling indexing.
- [ ] Configure monitoring, alert routing, uptime checks, database health signals, and secret-safe structured logs. Confirm tokens, passwords, reset links, and request bodies are excluded.
- [ ] Define support ownership, backup review cadence, access review cadence, and emergency credential rotation.

## Release checks

- [ ] Identify the reviewed source commit and confirm the release worktree is clean; use only an owner-approved private remote and push workflow.
- [x] `npm.cmd run lint` (latest local validation)
- [x] `npx.cmd tsc --noEmit` (latest local validation)
- [x] `npm.cmd test` (33/33)
- [x] `npx.cmd prisma validate` (schema validation only; no database connection)
- [x] Isolated `npm.cmd run build -- --webpack` (Next.js 16.4.3; 36 routes; `.env` excluded and shared dev output untouched)
- [ ] Run approved staging end-to-end tests for registration, verification, login, reset, role access, assignments, client review, and tenant isolation.
- [ ] Confirm no test credentials/users or mock integration results are being represented as production data.
- [ ] Obtain business, security, privacy, and deployment approval; schedule the release and verify the rollback plan.

## Known blockers

- Administrator MFA code and the approved development migration are in place; authenticated enrollment/challenge/recovery testing is still required before production.
- Organization membership and tenant-scoped client queries/mutations are implemented; authenticated membership and cross-organization runtime tests remain pending.
- Complete client, freelancer, and administrator workflows remain partial; the current deliverable flow stores text summaries only.
- Secure object storage and file workflows are not configured.
- Odoo synchronization and non-email Microsoft 365 workflows are not implemented.
- Public enquiry persistence/delivery and company/legal approval of the new noindex legal-page drafts are unresolved.
- Production monitoring, restore verification, and release acceptance have not been completed.
