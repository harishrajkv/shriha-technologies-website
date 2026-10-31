# Private source backup and recovery

## Current state

The private repository [`harishrajkv/shriha-technologies-website`](https://github.com/harishrajkv/shriha-technologies-website) was verified private during the earlier backup setup. The original verification recorded `acb62e92ecbb6010f9a0b9618fdd6bcf339dbcc3`; later project records say `f38a34b4bcda1cd12f65e019988d59e56f41bb6e` was pushed. At the start of the 2026-10-30 unattended session, local `HEAD` and the cached `refs/remotes/origin/main` both resolved to `f38a34b4bcda1cd12f65e019988d59e56f41bb6e`, with no local commits ahead. The remote was not contacted during that session, so the cached tracking ref is not a fresh remote verification. This is a source-code backup, not a database backup. Future commits and pushes still require the appropriate owner approvals.

## Creating a verified backup

1. Confirm the Git repository root and branch with `git rev-parse --show-toplevel` and `git status --short --branch`.
2. Review `.gitignore`. Confirm environment files, private keys, credentials, dependency folders, generated Prisma code, and build outputs are ignored. Keep `.env.example` limited to safe placeholders.
3. Before staging, inspect the candidate file list and run an approved secret scan over both the working tree and Git history. Do not print secret values in terminals, logs, or review notes. Stop if a real credential is found; remove it from the candidate snapshot and rotate it using the approved credential process. A secret in prior commits requires history cleanup and rotation before publishing.
4. Run the relevant tests and `git diff --check`. Stage only the reviewed project files, then inspect `git diff --cached --name-only`, `git diff --cached --stat`, and `git diff --cached --check`.
5. Commit locally only after owner approval. Do not include local environment files or generated/build artifacts.
6. Authenticate with GitHub CLI using the browser flow when prompted, then run `gh auth setup-git` to enable Git's credential helper. Before creating a repository or pushing, obtain the owner's separate approval. Create only `shriha-technologies-website` as a **private** repository.
7. Configure `origin` only for the approved private repository. Before every push, verify the repository visibility, inspect the exact commit and staged/worktree state, and obtain push approval.
8. Push the approved branch. Verify the pushed commit with `git ls-remote origin refs/heads/main` and confirm `isPrivate` is `true` using `gh repo view OWNER/shriha-technologies-website --json name,isPrivate,url`. Do not expose CLI credentials or authentication tokens.

## Restoring a working copy

1. On a trusted machine with Git and GitHub CLI installed, authenticate to the approved GitHub account using `gh auth login --web --git-protocol https`, then configure Git with `gh auth setup-git`.
2. Replace `OWNER` below with the verified GitHub owner and clone the private repository:

   ```powershell
   gh repo clone OWNER/shriha-technologies-website
   Set-Location .\shriha-technologies-website
   ```

3. Verify `git remote -v`, `git status --short --branch`, and the latest commit. Check that the repository is private before continuing.
4. Install dependencies from the lockfile with `npm ci`. Generate Prisma client code through the project scripts as needed; generated output is not part of the backup.
5. Obtain development credentials independently from the approved secret store or owner. Create a new local `.env` from `.env.example`, and verify both database URLs target the intended development branch without printing their values. Never retrieve or reconstruct secrets from Git history.
6. Run `npm.cmd test`, `npm.cmd run lint`, and `npx.cmd tsc --noEmit`. Do not run migrations, bootstrap accounts, send email, or connect to production/backup databases without explicit approval.

## Recovery safeguards

- GitHub source backup is not a database backup. Use the database provider's approved backup and restore process separately.
- Never commit `.env`, `.env.local`, credentials, tokens, private keys, database URLs, `.next`, `node_modules`, or generated build artifacts.
- If a credential may have entered Git history, immediately stop pushing, notify the owner through the approved channel, rotate/revoke it, and arrange reviewed history removal. Deleting the latest file alone does not remove a secret from history.
- Do not deploy from a restored checkout or modify Neon production/backup branches as part of source recovery.
