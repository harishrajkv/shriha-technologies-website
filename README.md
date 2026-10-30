# Shriha Technologies

Responsive corporate website and early client, freelancer and administrator portal foundations built with Next.js, TypeScript, Better Auth, Prisma and PostgreSQL.

## Local development

1. Use a supported Node.js version for the installed Next.js release.
2. Copy `.env.example` to `.env` and set values using approved, non-production services. Prisma CLI and Next.js both load this file. Keep secrets local; `.env` is ignored by Git. Never commit secrets or paste them into chat.
3. Configure an approved PostgreSQL database. `DATABASE_URL` is the application's runtime URL; use the provider's pooled endpoint if appropriate for the hosting platform. `DIRECT_URL` is the non-pooler endpoint used by Prisma Migrate. If `DIRECT_URL` is omitted, Prisma falls back to `DATABASE_URL`. This workspace is configured for the original Neon development branch; verify target hostnames locally without printing URLs before any database operation. Never reuse development settings for production.
4. Generate a high-entropy auth secret locally, for example with `node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"`, and set `BETTER_AUTH_SECRET`. Set `BETTER_AUTH_URL` to the exact local app origin, normally `http://localhost:3000`.
5. For registration, verification and password recovery in a new environment, configure Microsoft Graph email values in `.env` only after the tenant owner approves the app registration, required application permissions and sending mailbox. This workspace has a previously tested Graph configuration; never copy or display its secrets. No email is sent by running the app alone.
6. On a new, empty development database, review the checked-in migrations and apply them only after verifying and approving the target. For this existing workspace, the original development branch migration was already applied with explicit approval; do not rerun migrations as a setup shortcut.

The portal registration and password-recovery actions are disabled when required database/auth or Graph settings are missing. `.env.example` intentionally contains no credentials.

## PostgreSQL recommendation

For development and an eventual hosted Next.js deployment, **Neon** is a good starting choice: managed PostgreSQL, separate database branches for development/previews, and pooled and direct connection endpoints. Create a non-production project/branch first, select a region compatible with the application host and business data-residency requirements, and review the paid production plan's backup, restore, availability and support guarantees before production use. Provider selection and account creation require the owner's approval.

Use the provider's **pooled** TLS connection string as `DATABASE_URL` when appropriate for the hosting environment, and its **direct/non-pooler** TLS string as `DIRECT_URL` for migration commands. This repository's app currently uses Prisma's `pg` adapter and a Node.js `pg` pool; if the eventual host requires a serverless/edge-specific driver, review the adapter choice before deployment.

Treat each URI as a password: obtain it from the provider console, don't paste it into chat or terminal commands, don't put it in source control, and keep it only in ignored `.env` locally and the deployment platform's secret manager remotely. URL-encode reserved characters in credentials (or copy the provider-generated URI), require TLS, and rotate credentials if they are exposed. A representative shape is:

```text
postgresql://<role>:<url-encoded-password>@<provider-host>:5432/<database>?sslmode=require
```

Never use a real connection URI in documentation, commits, screenshots or support messages.

## Prisma migration commands

The initial migration is in `prisma/migrations/20261029164500_portal_foundation`; `20261029204500_add_rate_limit_id` was subsequently applied to the original development branch under explicit approval. Production and the backup branch were not targeted. For a **new, empty development database**, configure `.env`, review both migrations, verify the target and obtain approval before running:

```powershell
npm run db:validate
npm run db:generate
npm run db:deploy
npx prisma migrate status
```

`migrate status` and `db:deploy` contact the configured database. Run them only after selecting and approving the development database. Do not apply this initial migration to a database that may already contain tables or data without first reviewing its state and agreeing on a baseline/reconciliation plan.

For a future schema change, create a migration only after checking the exact development target and obtaining approval for the database operation. Review generated SQL for data preservation before applying it. In staging/production, use that environment's approved secret manager and a reviewed release pipeline; never use `migrate dev` against production or run a migration without explicit approval.

## Administrator bootstrap

After the approved database and email configuration are available and the migration is applied:

1. Set `INITIAL_ADMIN_EMAILS` to the approved administrator email addresses in `.env`.
2. Run `npm run admin:bootstrap` and follow the local prompts for each administrator. The script allows at most two administrator accounts and does not ask for or print a password.
3. Each administrator verifies their mailbox and uses the portal password-reset flow to set a password.

Never expose or commit `.env`. Do not run database migrations or bootstrap against production without explicit owner approval.

## Current portal scope

- Client and freelancer registration/sign-in with verified email, secure password reset and profile editing.
- Freelancer accounts require both email verification and administrator approval.
- Admin sign-in and dashboard foundations include user overview, pending freelancer review, project assignment, quote-request status progression and audit activity.
- Clients can request quotations and review submitted work summaries. Approved freelancers can submit text summaries only for assigned projects. These workflow endpoints enforce server-side roles/ownership/state checks and write audit events.
- Quote statuses do not generate or store priced quotations. Existing invoice/payment views are read-only summaries.
- Odoo currently has a typed configuration boundary only; no Odoo connection or synchronization is implemented. Organization membership/isolation, file upload/storage, support, messaging, timesheets, contracts, complete financial workflows, administrator MFA and operational Microsoft 365 synchronization remain future phases.

## Checks

```powershell
npm run db:validate
npm run db:generate
npm test
npm run lint
npx tsc --noEmit
npm run build
```

Prisma client generation runs on dependency installation. Database validation/generation and the production build do not require connecting to a live PostgreSQL server; applying migrations does.
