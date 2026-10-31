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
- [x] After explicit approval, applied `20261030170000_add_project_task_milestone_document_models` only to the verified original development branch. It adds task, milestone, task-assignment, and private document metadata tables without modifying existing records. Prisma reports the schema up to date; production and backup branches remain untouched.
- [x] After explicit approval, applied `20261030173000_add_quotation_records` only to the verified original development branch. It adds versioned quotation/line-item, expiry, and client decision records without altering existing records. Production and backup branches remain untouched.
- [x] After explicit approval, applied `20261030180000_create_projects_from_accepted_quotations` only to the verified original development branch. It links a unique accepted quotation to a newly created project; the additive migration does not modify existing records. Production and backup branches remain untouched.
- [x] After explicit approval, applied `20261030183000_add_support_ticket_workflows` only to the verified original development branch. It adds organization-scoped support tickets and messages without modifying existing records. Production and backup branches remain untouched.
- [ ] Review `20261030190000_add_versioned_document_scan_metadata` in `AZURE_STORAGE_DESIGN.md`; it is prepared locally and unapplied. Obtain separate owner approval before any migration operation. Its backfill initializes each existing document as its own version group at version 1.
- [ ] Review `20261030193000_add_notification_outbox`; it is prepared locally and unapplied. The unique event key supports deduplication; recipient references and event/entity IDs are stored rather than email addresses or message bodies. Obtain separate owner approval before applying it.
- [ ] Treat expired `sending` notification leases as `delivery_unknown`, not retryable; reconcile with provider evidence before any manual resend. Automatic retries are limited to token failures before sending and explicit Graph 429 responses.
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
- [ ] Azure Blob Storage is the selected target, but no resource, SDK, or storage credential is configured. Do not provision resources, register providers, change permissions, or enable uploads without separate approval and an approved cost estimate.
  - Planning inputs received: UK South; PDF, DOCX, XLSX, PPTX, PNG/JPG, CSV/TXT; maximum upload size 25 MiB; prefer a private endpoint if supported, otherwise restrict endpoint access. Hosting provider is unknown, retention/deletion policy is undecided pending company policy and qualified privacy review, and the Defender scan cap is deferred until a current cost estimate is reviewed. These inputs do not authorize provisioning.
  - Before provisioning, confirm the Azure subscription and development resource group, hosting provider and its managed-identity/networking support, expected monthly upload/scanned GB, average retained GB, download/egress and operation volumes, monthly malware-scanning cost ceiling, retention/deletion rules, quotas, and audit requirements. Do not include subscription credentials or secrets in this checklist.
  - Provision a development-only StorageV2 account and private container. Explicitly disable anonymous blob access, require HTTPS, and use platform encryption at rest. Decide whether the application endpoint needs a private endpoint or a restricted public endpoint; a private container alone does not restrict network access.
  - Prefer a host-supported Microsoft Entra managed identity with least-privilege blob data access. Do not use shared account keys or grant permissions until separately approved.
  - Before accepting uploads, enable Defender for Storage on-upload malware scanning and define Event Grid prerequisites/handling. Keep files inaccessible while scan status is pending, unknown, failed, or malicious; allow downloads only after a verified clean result. Microsoft documents per-GB scan billing and that scanning halts at the configured monthly cap, so the application must fail closed if scanning is unavailable or capped. Obtain the current regional price and approve a scan cap before enablement.
  - Initial UK South retail-price estimate (planning only; GBP, subject to the Azure agreement and later price changes): at 5 GB scanned/month, Defender malware scanning is about £0.57/month (£0.1132/GB); one Standard Defender for Storage account is about £7.37/month (£0.0101/hour × 730 hours); 10 GB average Hot LRS storage is about £0.15/month (£0.0145/GB-month); and 1,500 simple Hot LRS read/write operations are under £0.01/month at the listed rate. Using unrounded components, the modeled subtotal is approximately £8.09/month. This is not a quote or a spend approval.
  - The estimate excludes private-endpoint/network charges, internet egress, Defender-related storage reads/indexing/Event Grid notifications, other account transactions, taxes, and any agreement-specific adjustments. Microsoft's Defender documentation notes that scan caps can be exceeded by a confidence interval of up to 20 GB and that scanning then stops; the cap is not a strict bill ceiling. The 5 GB/month volume is an initial estimate only. Validate all pricing and the desired scan cap in the signed-in Azure calculator before provisioning.
  - Implement server-side allowlisted type and size validation, content inspection, generated object names, per-tenant authorization, private downloads, audit events, and documented retention/deletion behavior before enabling file access. Do not expose storage credentials or container access to client components.
  - References: [Microsoft Defender for Storage on-upload malware scanning](https://learn.microsoft.com/en-us/azure/defender-for-cloud/on-upload-malware-scanning), [Defender for Storage pricing and cost controls](https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-storage-introduction#pricing-and-cost-controls), [Defender for Cloud pricing](https://azure.microsoft.com/en-us/pricing/details/defender-for-cloud/), [Blob Storage pricing](https://azure.microsoft.com/en-us/pricing/details/storage/blobs/), [Azure Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices), [prevent anonymous read access](https://learn.microsoft.com/en-us/azure/storage/blobs/anonymous-read-access-prevent), and [authorize blob access with Microsoft Entra ID](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory). Retail list rates are estimates, not a quote; verify them against the Azure agreement and current calculator before provisioning.
- [ ] Approve the privacy/cookie/terms draft content, consent behavior, data retention, account export/deletion, and incident-response procedures with qualified reviewers before removing draft notices or enabling indexing.
- [ ] Configure monitoring, alert routing, uptime checks, database health signals, and secret-safe structured logs. Confirm tokens, passwords, reset links, and request bodies are excluded.
- [ ] Define support ownership, backup review cadence, access review cadence, and emergency credential rotation.

## Release checks

- [ ] Identify the reviewed source commit and confirm the release worktree is clean; use only an owner-approved private remote and push workflow.
- [x] `npm.cmd run lint` (latest local validation)
- [x] `npx.cmd tsc --noEmit` (latest local validation)
- [x] `npm.cmd test` (87/87; local mock/unit suite, no database or live integration)
- [x] `npx.cmd prisma validate` (schema validation only; no database connection)
- [x] `npm.cmd run lint` and `npx.cmd tsc --noEmit` (latest unattended batch)
- [x] Isolated `npm.cmd run build -- --webpack` (Next.js 16.4.3; `.env*` excluded, placeholder-only settings, shared `.next` untouched)
- [ ] Run approved staging end-to-end tests for registration, verification, login, reset, role access, assignments, client review, and tenant isolation.
- [ ] Confirm no test credentials/users or mock integration results are being represented as production data.
- [ ] Obtain business, security, privacy, and deployment approval; schedule the release and verify the rollback plan.

## Known blockers

- Administrator MFA code and the approved development migration are in place; authenticated enrollment/challenge/recovery testing is still required before production.
- Organization membership and tenant-scoped client queries/mutations are implemented; authenticated membership and cross-organization runtime tests remain pending.
- Project status transitions, project/task assignments, milestones, quotation pricing/revisions/expiry/acceptance, transactional project creation from accepted quotations, task review, client deliverables and approval-gated closure are implemented; authenticated runtime tests remain pending. Accepted quotations do not create invoices.
- New project assignments are portal invitations: freelancers must accept before the project can start or they can receive tasks/submit work. Declined invitations can be reissued during planning. Client invoice views expose issued/paid records only; drafts and void records remain administrator-only. These rules have local policy tests but still need approved authenticated workflow tests.
- Private document metadata is modeled. The local storage policy, Azure REST adapter, mock adapter, tenant-aware authorization, fail-closed scan/download logic, file validation, and short-lived grant tests are implemented but not wired into an endpoint. One version/scan-metadata migration is prepared but unapplied. Azure Blob Storage is not provisioned; real uploads/downloads require separate provisioning/credential approval plus authenticated scan-result handling, persistent workflow wiring, malware scanning, access control, retention, and deletion policies. See `AZURE_STORAGE_DESIGN.md`.
- Paid-status updates, external payments, freelancer-payment mutations, support notifications, and broader messaging remain incomplete. Draft invoice creation/issuance and support-ticket creation, replies, and administrative status transitions are implemented.
- Generic notification templates/Graph sender/outbox worker policies are locally mock-tested but are not persisted, scheduled, or triggered by portal workflows. The outbox migration is unapplied; no real Graph mail is sent.
- Complete client, freelancer, and administrator workflows remain partial; the current deliverable flow stores text summaries only.
- Secure object storage and file workflows are not configured.
- Odoo field mappings and an idempotent mock gateway/audit contract exist for CRM, Sales, Projects, Helpdesk and issued invoices; no live Odoo transport or non-email Microsoft 365 workflow is implemented. Confirm the Odoo version, unique external key, external partner/product/tax references, data ownership, endpoint and sandbox before enabling synchronization.
- Public enquiry persistence/delivery and company/legal approval of the new noindex legal-page drafts are unresolved.
- Production monitoring, restore verification, and release acceptance have not been completed.
