# Shriha Technologies Ltd — Master Implementation Plan

This plan expands the existing implementation roadmap into verifiable product phases. The existing Next.js application, Prisma schema, Better Auth integration, and public design remain the foundation; no replacement project or production changes are planned.

## Guardrails

- Use the original Neon development branch for approved development testing; never infer or switch database targets.
- Do not run migrations, bootstrap administrators, create test users, send real email, change external permissions, transact financially, or deploy without the required explicit approval.
- Keep credentials server-side and out of logs, browser bundles, reports, and documentation.
- Use a private local repository and confirm environment, credentials, and build-artifact ignore rules before staging; request approval before the initial commit, remote creation, or push.
- Reuse existing routes, components, models, and integrations. Do not claim a workflow is complete until its relevant tests pass.
- Identify each system of record before synchronizing data with Microsoft 365 or Odoo.

## Phase 1 — Authentication and access foundations (active)

- Complete safe client and freelancer registration, login/logout, email verification, password recovery, and session lifecycle checks.
- Enforce verified-email, role, and freelancer-approval requirements on the server for every protected route and API.
- Verify administrator access and bootstrap safeguards; require administrator MFA before production.
- Administrator TOTP enrollment, password reauthentication, recovery codes, sign-in challenge routing, and server-side admin page/API enforcement are implemented. After explicit owner approval, the additive migration was applied only to the original development branch; authenticated enrollment/challenge/recovery testing is still required.
- Authentication session creation/deletion now writes non-sensitive audit events using the existing `AuditLog` table; password resets revoke existing sessions. Audit persistence errors are logged without failing authentication requests.
- Administrator bootstrap count, account creation, and promotion are now serialized across concurrent runs by a PostgreSQL transaction-scoped advisory lock; no schema change is required.
- The initial tenant model is shared company records with administrator-managed memberships and no invitation emails. After explicit approval, migration `20261030163000_add_organization_tenancy` was applied only to the original development branch. Existing clients were backfilled into distinct organizations without merging same-name accounts. Client project, quote-request, deliverable and invoice access is membership-scoped; administrators can add/remove verified client members with MFA, rate limits and audit events. Authenticated tenant flows and cross-organization denial still need runtime tests.
- Add rate-limit, authorization, audit, and account-lifecycle tests.
- All custom portal mutation endpoints now enforce account-scoped persistent limits using the existing `RateLimit` table; proxy-level controls for anonymous traffic remain required.
- The administrator dashboard's open-quotation total now includes `responded` requests, which remain open until an administrator closes them; the shared workflow status list is covered by regression tests.
- Client and freelancer dashboard stat cards now use separate account-scoped aggregate counts instead of the capped recent-record lists.
- Dynamic `robots.txt` and `sitemap.xml` routes use the configured canonical `BETTER_AUTH_URL`, require HTTPS in production, and expose only indexable public pages; portal/API routes are excluded from crawling and legal drafts remain outside the sitemap.
- Repository recovery: Git for Windows and the local `main` repository are available. Scans found no high-confidence credential patterns in the tracked snapshot or Git history; `.gitignore` excludes environment files, private keys/certificates, credentials files, secrets directories and build artifacts. The local `.env` is ignored and untracked. The private repository [`harishrajkv/shriha-technologies-website`](https://github.com/harishrajkv/shriha-technologies-website) is verified private; application-code checkpoint `acb62e92ecbb6010f9a0b9618fdd6bcf339dbcc3` was pushed to `origin/main`. See [BACKUP_AND_RECOVERY.md](./BACKUP_AND_RECOVERY.md) for recovery steps. This is a source backup only; future commits and pushes still require explicit approval.
- The new privacy, cookie and terms routes are accessible draft outlines marked `noindex, nofollow`; no legal content is approved yet. Latest browser checks at 390px showed the draft notices and no horizontal overflow.
- The organization-tenancy and administrator audit-history implementation is backed up in the verified private repository at `origin/main` commit `011c880c785f65685ab673f47a47e8032e0a6606`; the worktree was clean after pushing. Any future push requires separate approval.
- Current hold: the development client test account remains unverified on the last read-only check. Its existing verification link must be retried on the same machine while the localhost app is running; do not resend without approval.
- The tenant and audit-history batch passed 33 automated tests, lint, TypeScript, Prisma validation/generation, and an isolated Next.js 16.4.3 Webpack production build with 36 routes. `prisma migrate status` reports the development schema up to date; read-only aggregate checks found no owner-membership gaps. Anonymous admin membership and client quote mutations returned 401. No production/backup database change, email, account bootstrap, or deployment occurred in this batch.

## Phase 2 — Public website

- Preserve the current navy/cyan design and improve responsive, accessible navigation and page metadata. Industries, How We Work, Freelancer Opportunities, and an evergreen News/Insights page are implemented without fabricated company/sector achievements or testimonials.
- Privacy, cookie, and terms routes now contain visibly labeled review drafts and `noindex` metadata. Obtain company/legal approval for final copy and operational details before removing draft labels or allowing indexing.
- Replace `mailto:`-only enquiry handling with validated server-side submission after agreeing the recipient, retention, spam controls, and delivery behavior.
- The public quote form now trims and validates its fields and enforces bounded lengths before preparing a `mailto:` draft; two unit tests cover valid normalization and invalid/overlong submissions. It still stores no data and does not send email. Server-side handling remains blocked on approved recipient, retention, anti-spam, and delivery decisions.
- Privacy, cookie, and terms routes now contain clear working-draft notices and `noindex`; company/legal approval is required before publication as approved policy.
- Test keyboard navigation, reduced motion, mobile layouts, metadata, and all public forms.
- The mobile menu now closes on Escape and restores focus to its toggle; the 390px browser check verified the expanded state, visibility, and focus return.
- A shared keyboard skip link now targets the focusable main-content wrapper across public and portal routes. The isolated production build and preview verified hidden-by-default styling, visible-on-focus behavior, and focus transfer to the target.
- All ten indexable public pages now emit page-specific Open Graph and Twitter title/description metadata; the text-only metadata is tested without inventing image assets or canonical domains.
- The new public routes were checked at a 390px viewport; no horizontal overflow was found and the mobile menu opened.

## Phase 3 — Client portal

- Add organization profiles and memberships, quote lifecycle, project/milestone tracking, private document delivery, deliverable approvals, invoices/payment status, support, messaging, notifications, and activity history.
- Enforce organization-level authorization in server components, APIs, queries, and file access.
- Test cross-organization denial and normal authorized workflows.
- Client dashboards, quote requests, deliverable reviews and invoices are scoped through shared organization membership. Admin-managed membership controls are implemented and the approved additive migration is applied to development. Existing client users can approve a submitted text work summary or request changes; the API scopes reviews through the owning project and records an audit event. Files, formal quotations, messages, support and authenticated tenant-flow tests remain.

## Phase 4 — Freelancer portal

- Add profile, skills, availability, approval, assigned work, task acceptance, deliverable submissions/revisions, timesheets where applicable, contracts, payment visibility, notifications, and communication.
- Limit every record and file to the approved freelancer and explicit assignments.
- Test pending/rejected/approved transitions and cross-freelancer denial.
- Administrators can assign only verified, approved freelancer accounts. A freelancer can submit a text summary only to a currently assigned project; the transaction records an audit event. File upload, revisions/versioning, task acceptance, timesheets and contracts are not implemented.

## Phase 5 — Administrator portal

- Add authorized client/organization, freelancer, quote, project, assignment, milestone, deliverable, invoice, support, permission, and audit workflows.
- Protect privileged operations with MFA, least privilege, validation, audit history, and safe pagination.
- Test each operation using role- and ownership-specific cases.
- Existing admin foundations include freelancer review, project assignment, quote-request status progression, recent users, and an MFA-protected paginated audit-history page. Admins can add/remove verified client organization members through a rate-limited and audited endpoint. Quote status progression is administrative tracking only; no quote pricing, generated quotation or client communication is persisted. Authenticated tenant/MFA validation, permissions and remaining operations are outstanding.

## Phase 6 — Business lifecycle

- Implement controlled transitions for lead → quote → accepted quotation → project → assignment → delivery → client approval → invoice → freelancer payment → closure.
- Define required preconditions, owners, idempotency, audit events, notifications, and failure recovery for every transition.
- Do not create live financial records during development.
- The implemented slice covers existing quote-request triage, approved-freelancer assignment, text-summary submission, and client approve/request-changes decisions. The remaining lifecycle stages are not represented as a complete workflow; invoice/payment records remain read-only summaries.

## Phase 7 — Microsoft 365 and Odoo integrations

- Inventory existing configuration and agree data ownership/mappings before implementing synchronization.
- Keep Graph credentials and tokens server-only; use the approved support mailbox for transactional mail.
- Implement Odoo adapters with least privilege, idempotency, retries, reconciliation, and observable failures; test against mocks or an approved non-production instance when credentials are unavailable.
- Never change Entra, Exchange, or Odoo production settings without approval.
- Microsoft Graph is currently used for authentication email only and its one explicitly approved delivery test was confirmed by the recipient. Odoo remains a settings/interface boundary; the Odoo version, test instance, system-of-record map and API credentials are not available for safe implementation.

## Phase 8 — Documents and files

- Use private object storage for files rather than PostgreSQL blobs.
- Enforce file type/size checks, authorization, malware-scanning integration points, versioning where required, and audit history.
- Keep legally unreviewed templates clearly marked as drafts.
- No object-storage provider is configured and no file-upload/download workflow exists. Do not collect file credentials or enable uploads until an approved private storage target and retention/scanning policy are supplied.

## Phase 9 — Security, privacy, and compliance

- Add server-side validation/authorization, rate limiting, secure headers, CSRF protections appropriate to Better Auth, secure file handling, audit logging, error monitoring, retention controls, deletion/export workflows, and privacy/cookie consent.
- Record UK GDPR/legal questions for professional review rather than presenting legal advice.
- Complete a security review and resolve material findings before production.
- Mutating portal APIs now share strict same-origin checks, and workflow operations perform role, ownership/assignment, organization membership and state-transition checks server-side. Database-backed account-scoped rate limits cover all seven custom portal mutation APIs. Baseline response headers set `X-Content-Type-Options`, `X-Frame-Options`, and `Referrer-Policy`; CSP/HSTS remain gated on host/domain review. Authenticated cross-organization and MFA flow validation, trusted proxy limits for anonymous traffic, file controls, monitoring, retention and a security review remain outstanding.

## Phase 10 — Automated quality assurance

- Expand unit, integration, and browser tests across auth, tenant isolation, workflows, files, Graph, and Odoo.
- Run lint, TypeScript, Prisma validation/generation, migration status, focused tests, and production build checks.
- Keep external integrations mocked unless a live test is explicitly approved.
- Latest checks: all 33 unit tests, ESLint, TypeScript, Prisma validation/generation, migration status and an isolated Next.js 16.4.3 Webpack production build passed. The build included `/portal/admin/audit`, excluded `.env`, and did not touch the shared development `.next` output.

## Phase 11 — Production readiness

- Prepare deployment/environment configuration, domain/TLS guidance, monitoring, alerts, backup/restore and rollback procedures, and a release checklist.
- Verify backup recovery and production configuration without modifying production data.
- Require explicit approval for production deployment, DNS changes, paid services, or production integrations.
- See [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md) for the current readiness gates. Production is not ready.

## Delivery order and immediate next actions

1. Complete authenticated administrator TOTP enrollment, sign-in challenge, recovery-code, lockout, organization membership add/remove, and cross-organization denial tests using approved test accounts. Do not bootstrap an admin or send email without separate approval; production and backup databases remain out of scope.
2. Ask the Microsoft 365 administrator to inspect Exchange **Message trace**, the full 550 5.7.708 NDR, Defender outbound-spam alerts/restricted entities, and outbound policy. Do not change tenant settings or send another test message without approval. Graph HTTP 202 is acceptance, not delivery.
3. Continue schema-compatible work and add mocked/integration tests where they can be run without external services or database writes.
4. Run authenticated tenant membership and cross-organization denial tests. Support/messages, timesheets, formal quotation/invoice actions, and file storage still need separate schema/storage design and migration/provider approval.
5. Confirm Odoo version, approved test endpoint, record ownership/mappings, and credentials before coding or calling the live service. Obtain company-reviewed privacy/legal copy before publishing legal policy pages as approved.
6. Add trusted proxy-level rate limits for anonymous traffic and runtime integration tests for database-backed portal throttling. Continue avoiding concurrent builds against the development server's shared `.next`.

Phases are deliverable milestones, not claims that the platform is production-ready. Work stops at approval gates and resumes with the smallest safe, testable batch.
