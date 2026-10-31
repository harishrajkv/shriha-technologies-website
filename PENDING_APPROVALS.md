# Pending approvals

This queue records actions that must remain blocked until the owner returns and gives explicit, scoped approval. Approval for one item does not authorize another. No queued action was executed during the unattended session.

## Database

### APR-DB-001 — Apply document version/scan metadata migration

- **Requested action:** Review and, only after separate approval, apply `20261030190000_add_versioned_document_scan_metadata`.
- **Exact resources affected:** `ProjectDocument` schema on the verified original Neon **development** branch only. Production and backup branches are excluded.
- **Reason/dependencies:** Version grouping and scan audit metadata are needed before persistent document upload workflows can be wired. Review the migration SQL and confirm the database URLs target the original development branch without printing them.
- **Risk:** Medium — additive columns/indexes and a per-existing-row grouping backfill; still a shared database schema mutation.
- **Cost:** None expected.
- **Rollback/recovery:** Take/verify the approved development recovery point first. If rollback is needed, review and explicitly approve a down migration that removes only the newly added columns/indexes; this would discard document version/scan metadata created after application. Do not apply a rollback automatically.
- **Status:** **Awaiting explicit owner approval; not applied.**
- **Safe work completed:** Added a local schema/migration proposal and mock-tested document policy/adapter code. `prisma validate` passed without connecting to a database.

### APR-DB-002 — Authenticated portal workflow validation

- **Requested action:** Run authenticated role, MFA, tenant-isolation, quotation, support, invoice, and project lifecycle tests using only owner-approved existing accounts.
- **Exact resources affected:** Only the approved existing test accounts and, if the owner approves, the verified original development branch. Do not create accounts, bootstrap an admin, change password/email, or send messages.
- **Reason/dependencies:** Anonymous denials and pure policy tests do not prove authenticated workflows or cross-tenant behavior.
- **Risk:** Medium — authenticated reads and any explicitly approved test mutations can affect shared development records.
- **Cost:** None expected.
- **Rollback/recovery:** Prefer read-only tests. For any mutation test, obtain a per-test fixture/data plan and cleanup/recovery approval first; do not delete/reset shared data.
- **Status:** **Blocked until approved account/session and a read-only or fixture-safe test scope are supplied.**
- **Safe work completed:** Existing account-level policy helpers and isolated tests remain. This continuation added mock/pure-policy coverage for freelancer invitation response, accepted-assignment requirements, rate limiting, project-start preconditions, and client-visible invoice states. No live account was accessed or created.

### APR-DB-003 — Apply notification outbox migration

- **Requested action:** Review and, only after separate approval, apply `20261030193000_add_notification_outbox`.
- **Exact resources affected:** A new `NotificationOutbox` table, indexes, and `recipientId` foreign key on the verified original Neon **development** branch only.
- **Reason/dependencies:** Durable portal notifications need an idempotent event key, lifecycle/attempt state, and a leased claim mechanism. The table stores user/entity references and delivery state, not recipient email or message bodies.
- **Risk:** Medium — additive schema change and future background delivery behavior. A worker must mark expired `sending` leases `delivery_unknown`, never automatically retry a possibly accepted email.
- **Cost:** None expected; email provider charges, if any, are not estimated or approved here.
- **Rollback/recovery:** Review and approve a down migration before application. Dropping the new table would lose queued/sent state and idempotency history; do not drop it automatically. Take/verify the development recovery point first.
- **Dependencies:** Review migration SQL, define the atomic queue claim and expired-lease policy, approve notification preferences/recipient rules, and separately approve any real email sending.
- **Status:** **Awaiting explicit owner approval; not applied.**
- **Safe work completed:** Generic templates, delivery-state policy, Graph sender and worker contracts, conservative retry handling, and mocked tests. No Graph request or email was sent.

## Azure and file handling

### APR-AZ-001 — Provision development Azure Blob and Defender for Storage

- **Requested action:** Approve an exact account/resource group, UK South deployment, private StorageV2 container, network controls, least-privilege Entra identity, Defender for Storage scanning, Event Grid handling, and cost cap.
- **Exact resources affected:** A new development-only Azure storage account/container, Defender for Storage settings, Event Grid resources, and related identity/network permissions. No subscription/resource group was selected or changed.
- **Reason/dependencies:** Real client/freelancer document upload/download requires private storage and authenticated malware scan results. Hosting provider and its managed identity/private endpoint support remain unknown.
- **Risk:** High — confidential business documents, identity/permissions, network exposure, and paid services.
- **Cost estimate:** Initial retail model is approximately **GBP 8.09/month** for one Defender account, 5 GB scan, 10 GB Hot LRS storage, and the estimated operations. It excludes private networking, egress, additional scan-related storage/Event Grid charges, taxes, and account agreement rates. It is not a quote or authorization. The Defender scan cap is undecided and Microsoft documents up to 20 GB of confidence-interval overage before scanning stops.
- **Rollback/recovery:** Disable new uploads and revoke the approved app identity; retain documents until a reviewed retention/deletion plan is approved. Do not delete the account/container or purge files without separate explicit approval.
- **Dependencies:** Hosting provider, subscription/resource group, exact cost estimate, scan cap, fixed egress/private endpoint design, retention/deletion/legal-hold policy, quotas, alerts, and privacy review.
- **Status:** **Planning only; no resources, permissions, credentials, or uploads created.**
- **Safe work completed:** Documented proposed private-container design and cost comparison; added isolated Azure REST and mock adapters and local access/scanning policies. No adapter is wired to the portal.

### APR-AZ-002 — Apply document metadata migration and enable uploads

- **Requested action:** Separately approve the migration in APR-DB-001 and a later, reviewed implementation/release plan before adding an upload/download route.
- **Exact resources affected:** Local application code and, after separately approved migration, the development `ProjectDocument` table and approved Azure development account.
- **Reason/dependencies:** Current code does not persist upload metadata, authenticate Event Grid scan results, enforce retention/deletion, or expose a portal file route. The tested adapter alone is not production-ready.
- **Risk:** High — tenant data disclosure or malicious content access if enabled prematurely.
- **Cost estimate:** Dependent on APR-AZ-001.
- **Rollback/recovery:** Keep upload/download routes disabled until tests pass. Disable feature access and preserve objects/metadata while a reviewed recovery plan is carried out.
- **Dependencies:** APR-DB-001; APR-AZ-001; approved storage permissions; authenticated callback design; host/network details; retention/legal review; cross-tenant tests.
- **Status:** **Not enabled.**
- **Safe work completed:** Pure validation, scan-state, authorization and short-lived grant functions plus fake-fetch/in-memory tests. The upload/download route and authenticated scan callback are explicitly absent.

## Source control and external services

### APR-GIT-001 — Create local checkpoint commit

- **Requested action:** Review the full candidate file list/diff and approve one local commit of the existing worktree.
- **Exact resources affected:** Local `main` branch only; current work includes the pre-existing portal workflow changes and this unattended storage batch. Cached `origin/main` and `HEAD` were equal at `f38a34b4bcda1cd12f65e019988d59e56f41bb6e` at session start.
- **Reason/dependencies:** Preserve a reviewed local checkpoint before future substantial work.
- **Risk:** Low/medium — records current source history; accidental staging could include unrelated or sensitive files.
- **Cost:** None.
- **Rollback/recovery:** Do not rewrite history. If a committed change later needs reversal, review an explicit revert commit. No staging or commit has occurred in this session.
- **Dependencies:** Review candidate paths, confirm no secret or generated artifacts, pass final tests, and owner approval.
- **Status:** **Awaiting explicit owner approval; not committed.**
- **Safe work completed:** Worktree, deletions, ignore rules, changed-path candidates and a redacted high-confidence worktree/history secret scan were inspected. The scan matched only the documented placeholder URI in `README.md`; no values were printed. Full tests, lint, TypeScript, Prisma validation, and isolated build passed. No commit was created.

### APR-GIT-002 — Push checkpoint to private GitHub

- **Requested action:** Separately approve pushing the reviewed local checkpoint to the existing verified private repository.
- **Exact resources affected:** `origin/main` for `harishrajkv/shriha-technologies-website`; this session did not contact the remote or verify current privacy/remote head.
- **Reason/dependencies:** Maintain the private source backup after the local commit has been reviewed and approved.
- **Risk:** Medium — external source publication even to a private repository; accidental secrets cannot be fully remediated by deleting the latest commit.
- **Cost:** None expected.
- **Rollback/recovery:** Do not force-push or rewrite history. If anything sensitive is found, stop, rotate/revoke it, notify the owner, and use an explicitly reviewed history-removal plan.
- **Dependencies:** APR-GIT-001; fresh remote privacy and head verification; approved exact commit and push.
- **Status:** **Awaiting separate explicit owner approval; not pushed.**
- **Safe work completed:** Verified local branch and cached tracking ref match at startup; no network push/fetch was attempted.

## Identity, email, integrations, and release

### APR-EXT-001 — Microsoft 365 live email or tenant changes

- **Requested action:** Any real email, mailbox/Entra/Exchange/Defender setting change, permission change, credential rotation, or new external user invitation.
- **Exact resources affected:** Microsoft 365 tenant, sender mailbox, recipients, Graph app registration, or identity permissions as scoped by a later request.
- **Reason/dependencies:** Exchange 550 5.7.708 remains an external delivery issue. Admin Message Trace, the full NDR, Defender outbound-spam alerts/restricted entities, and outbound-mail policy must be checked by the Microsoft 365 administrator.
- **Risk:** High — external communication, identity permissions, and tenant policy.
- **Cost:** Unknown; no paid change is requested.
- **Rollback/recovery:** Preserve current settings; any proposed change needs a documented prior-value record and approved rollback before execution.
- **Status:** **No further email or tenant change performed.**
- **Safe work completed:** Local code/docs only; no real Graph request was made.

### APR-EXT-002 — Odoo live integration

- **Requested action:** Connect to a real Odoo instance, change Odoo configuration, or create/update CRM, Sales, Project, Helpdesk, or Invoice records.
- **Exact resources affected:** Unspecified Odoo tenant/database; endpoint, version, system-of-record map, and approved test environment are not known.
- **Reason/dependencies:** Integration ownership and idempotent data mappings must be agreed before any sync.
- **Risk:** High — customer and financial record mutation.
- **Cost:** Unknown.
- **Rollback/recovery:** No writes until a separate sandbox, idempotency/reconciliation plan, backup, and owner-approved rollback are defined.
- **Status:** **No Odoo connection or mutation performed.**
- **Safe work completed:** Added mock-tested CRM, Sales, Projects, Helpdesk and issued-invoice mappings with source-keyed idempotency and safe audit contracts. No live transport, connection or record mutation exists.

### APR-REL-001 — Production deployment, domain/DNS, or paid hosting

- **Requested action:** Any production deployment, DNS/TLS change, paid service purchase, production database change, or production/backup integration.
- **Exact resources affected:** Not selected; production infrastructure and database branches remain outside this session.
- **Reason/dependencies:** Production readiness, hosting, identity/network, monitoring, privacy, backup/restore, and rollback gates remain open.
- **Risk:** High.
- **Cost:** Unknown until provider and workload are approved.
- **Rollback/recovery:** Require a deployment-specific rollback and data recovery plan before execution.
- **Status:** **Not deployed; no production/backup data touched.**
- **Safe work completed:** Local test/build planning and readiness documentation only.
