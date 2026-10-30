# Shriha Technologies platform implementation plan

## Current delivery status

- **Public website:** the existing branded pages are preserved. Industries, How We Work, Freelancer Opportunities and evergreen News/Insights are present. Privacy, cookie and terms pages now contain review-only drafts with `noindex` metadata; final copy remains pending company/legal approval. The public quote form remains a `mailto:` handoff.
- **Database and authentication:** the original Neon development database is configured; the approved `RateLimit.id` migration has been applied there and Prisma last reported no pending migrations. Production and backup branches have not been modified.
- **Email:** Microsoft Graph app-only delivery from `support@shrihatechnologies.com` has been tested with explicit approval, and the recipient confirmed delivery. No further email is authorized by this plan.
- **Identity:** client/freelancer registration foundations, email verification/reset callbacks, role checks, freelancer approval gates, and unverified-user denial are implemented. A single development client test account was created under separate approval and remained unverified on the last read-only query. The existing verification link needs a same-machine retry; no further mail is authorized.
- **Portals:** initial role dashboards and profile editing exist. Admin quote-request triage, approved-freelancer assignment, assigned-project text-summary submissions, and client approval/change requests now have server-checked workflows. Full portals, tenant isolation, files and administrator MFA remain unfinished.
- **Integrations:** Microsoft Graph email is configured; Odoo remains an integration boundary without synchronization.
- The expanded phase breakdown and approval gates are maintained in [MASTER_IMPLEMENTATION_PLAN.md](./MASTER_IMPLEMENTATION_PLAN.md).

## Guiding decisions

- Deliver the work in independently reviewable batches, preserving the existing website and authentication system.
- Keep public marketing pages separate from authenticated client, freelancer and administrator areas.
- Establish authentication, authorization, privacy, auditability and integration boundaries before building portal workflows.
- Use Microsoft 365 and Odoo only after account owners approve the required application registrations, permissions and test environments. No external accounts or production records are changed as part of this plan.
- Confirm business workflows, data ownership, retention requirements and approved public copy with Shriha Technologies before production integrations.

## Phase 1 — Public corporate website

**Scope:** Preserve and improve the existing homepage; add shared navigation and footer; add About Us, Services, Leadership, Contact and Request a Quote routes; create the responsive navy/cyan visual system, motion and pointer-responsive 3D effects; add page metadata and accessible controls.

**Delivery checks:** Type-check, lint and production build; review desktop and mobile layouts; verify all routes, navigation, keyboard focus, reduced-motion behavior and form handoff.

**Boundary:** The quote form prepares an email and does not store or transmit submitted data to a backend.

## Phase 2 — Platform foundation and product definition

- **Progress:** Better Auth, Prisma and PostgreSQL are selected for the initial identity/data foundation. The approved additive migration is applied to the original development branch, and Microsoft Graph email delivery has been verified with an explicitly approved test. No production service was changed. No migration was generated or applied during the latest continuation.
- Confirm remaining portal workflows, hosting, file-storage, billing, support expectations and retention with the business.
- Extend the initial data model for organisations, memberships, conversations, files, timesheets and integration references as requirements are approved.
- Add environment-specific configuration, secrets management, CI checks, error reporting, audit-event conventions, backup/restore procedures and a security review.
- Define organisation membership and tenant isolation beyond the current role-based checks before introducing multi-organisation records.

**Remaining exit criteria:** approved workflow maps, threat model, non-production PostgreSQL environment, secrets/backup/monitoring procedures and security review.

## Phase 3 — Identity, access and shared portal foundation

- **Implemented foundation:** password-based sign-in, client/freelancer registration, email verification and reset flows; freelancer approval; one-time allowlisted admin bootstrap; server-side protected role routes; profile editing; audit events for admin approval; starter dashboards and role-boundary tests.
- Freelancer registrations are pending until both email verification and admin approval. Admin accounts are created only by the explicit bootstrap script.
- **Remaining:** complete end-to-end verification/login/recovery tests, invitations and notifications, organization-aware isolation, session lifecycle coverage, and administrator MFA. Bootstrap account-count checks are serialized with a PostgreSQL transaction-scoped advisory lock and remain covered by policy tests.
- Latest lint, TypeScript, Prisma validation and 20 unit tests pass. An isolated Next.js 16.4.3 production build using webpack passed without touching the existing development server's `.next` directory.
- Git recovery found no repository in the project or parent directories and no installed Git executable. Ignore rules and candidate files have been audited; installing Git via the available package manager needs owner approval before local initialization.

**Exit criteria:** approved environment is configured and end-to-end checks confirm each role enters only permitted areas.

## Phase 4 — Client portal

- Build a client dashboard for assigned projects, status, milestones, upcoming actions and relevant announcements.
- Add project detail views, approved documents/deliverables, project communications and support/contact workflows.
- Define client-side visibility, file access, notification preferences and history based on confirmed business rules.
- Add accessible responsive views and automated tests for tenant isolation and document permissions.
- **Current implementation:** client-owned summary queries, quote-request creation, and project-scoped approval/change-request decisions for text deliverable summaries. Formal quotation records, organisation membership, files, support and messaging remain unimplemented.

**Exit criteria:** representative client users can follow project progress and access only their organisation's permitted information.

## Phase 5 — Freelancer portal

- Build freelancer invitation, profile and onboarding flows, subject to approved identity and right-to-work processes.
- Add availability, skills, assignment visibility, project communication and timesheet submission/review workflows.
- Define approval, dispute, data retention and any payment/invoicing boundaries before implementation.
- Restrict freelancer visibility to explicitly assigned projects and approved information.
- **Current implementation:** approved/verified freelancer project assignment and text-only work-summary submission to currently assigned projects. Files, tasks, timesheets, contracts and revisions/versioning remain unimplemented.

**Exit criteria:** an invited freelancer can complete the agreed workflow without exposing other freelancers' or clients' records.

## Phase 6 — Administrator operations portal

- Add role-restricted administration for users, organisations, invitations, projects, assignments, content and support requests.
- Implement review/approval queues and controlled status transitions for any confirmed timesheet or invoice workflow.
- Record sensitive administrative changes in tamper-resistant audit events; require stronger authentication for privileged actions.
- Include safe search, pagination, exports with authorization checks, and operational dashboards only for verified data.
- **Current implementation:** freelancer approval, approved freelancer assignment, forward-only quote-request status changes, recent data and audit summaries. Quote status is tracking only; it does not issue priced quotes or message clients.

**Exit criteria:** administrators can perform agreed tasks with least privilege, traceability and tested separation from client/freelancer access.

## Phase 7 — Microsoft 365 integration

- Confirm the Microsoft 365 tenant, target workloads, data ownership and whether Microsoft Entra ID sign-in, Microsoft Graph, or both are needed.
- Register a least-privilege application only after written owner approval; use a development tenant first and request only necessary delegated/application permissions.
- Implement consent, secure token handling, revocation, retries, rate-limit handling and audit logging on the server.
- Add only approved workflows, such as calendar coordination, document links or email notifications; define conflict handling and source-of-truth rules.
- Test with non-production users and data before any production tenant consent or rollout.
- Microsoft Graph is currently used for authentication email only. An explicitly approved test message was delivered and confirmed; no other Microsoft 365 synchronization is implemented.

**Exit criteria:** owner-approved permissions, documented data flows, revocation procedure, integration tests and a reviewed production rollout plan.

## Phase 8 — Odoo integration

- Confirm the Odoo version, hosting model, company boundaries, API availability, data owners and systems of record.
- Agree field mappings and synchronization direction for only the approved records (for example, contacts, projects, timesheets or invoices).
- Use a dedicated least-privilege integration identity, protected credentials, idempotency, retries, reconciliation and observable sync failures.
- Validate against a separate Odoo test database; verify duplicate prevention, updates, deletion semantics and financial data handling.
- Roll out behind a feature flag with support and rollback procedures after owner approval.
- Odoo currently has only a typed settings/interface boundary. Version, test endpoint, record ownership, mappings and credentials are not confirmed, so no client or synchronization has been implemented.

**Exit criteria:** approved mappings, passing integration/reconciliation tests, documented support ownership and a controlled release plan.

## Phase 9 — Production readiness and continuous improvement

- Complete accessibility, performance, cross-browser, security and privacy validation; address findings before launch.
- Verify backups and restoration, monitoring and alerting, incident response, data export/deletion and retention procedures.
- Run end-to-end testing across public pages, all portal roles and integration failure scenarios.
- See [DEPLOYMENT_CHECKLIST.md](./DEPLOYMENT_CHECKLIST.md). Production is not ready; administrator MFA, organization isolation, secure file storage, operational monitoring and reviewed release controls are open.
- Conduct user acceptance testing with authorised stakeholders, provide operator guidance, and phase rollout with a rollback plan.
- Review usage and user feedback after launch; schedule maintenance and integration permission reviews.

**Exit criteria:** accountable owners sign off operational, security, privacy, support and rollout readiness.

## Sequencing and dependencies

1. Phase 1 is implemented and remains independently deployable.
2. The user-requested identity foundation from Phase 3 was brought forward alongside Phase 2; runtime use still requires approved database and Graph settings.
3. Full Phases 4–6 depend on validated shared authorization, organisation/data contracts and approved workflows.
4. Microsoft 365 email delivery requires the tenant/app/mailbox configuration and permissions to be approved; Odoo remains an unconnected contract only.
5. Phase 9 follows the portal and integration features selected for production.

## Phase 1 boundaries

Phase 1 itself did not include portal authentication, persistent quote submission, a database, file upload, Microsoft 365 or Odoo connections, external account changes, or production integrations. Those foundations are being introduced separately as described above; full project and file workflows are not complete.
