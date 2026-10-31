# Private document storage design

**Status: design and isolated code only.** No Azure resource, permission, credential, upload route, or database migration has been provisioned or enabled. The adapter is not wired into the portal. Do not treat this document or the local tests as production readiness or provisioning approval.

## Proposed flow

1. Authenticate the requester and load the project, organization membership or freelancer assignment, and current document row from the database. Derive organization and owner identifiers from those records, never request fields.
2. Enforce the 25 MiB limit, filename/extension allowlist, declared MIME match, and content signature before generating an opaque object key beneath the `quarantine/` prefix. Files are stored as `application/octet-stream` in a private container; never use a user-supplied filename as a storage key.
3. Write only to private storage. Create document metadata with `pending_scan`. Do not issue download authorization while the row is pending, unknown, failed, or quarantined.
4. Receive an authenticated Defender for Storage result through a separately designed server-side Event Grid receiver. Verify its authenticity, correlate it to the exact generated object key, and transition a pending row once to `clean`, `quarantined`, or `scan_failed`. Never trust a client-supplied scan result.
5. On every download, re-check the live session, email verification, role/approval, tenant membership or assignment, audience, and clean status. The short-lived HMAC grant is actor-bound and lasts 60 seconds; it does not replace the live access check. Serve bytes through an authenticated application endpoint, not a public blob URL or client-exposed storage credential.
6. Preserve document versions as separate immutable rows in one version group. Upload a new version into quarantine; keep the prior clean version available only under its existing policy while the new version is scanned. Do not overwrite or delete the prior object as part of upload.
7. Record non-content audit events for upload, scan transition, download authorization, and deletion. Do not log file bodies, tokens, SAS values, credentials, or signed download grants.

`src/lib/document-storage-policy.ts` contains pure validation, scan-state, tenant/role authorization, and short-lived grant rules. `src/lib/azure-blob-storage.ts` is an injected-token Azure Blob REST adapter that accepts only HTTPS Azure Blob endpoints, uses a private container configured by its caller, restricts new objects to the `quarantine/` prefix, uploads as opaque octet-stream data, returns no public URL, and bounds downloads. `tests/mocks/mock-document-storage.ts` is an in-memory adapter for isolated tests. No production code currently instantiates either adapter.

The adapter expects its caller to obtain an Entra token scoped for Azure Storage, keep that token server-side, ensure the container has anonymous access disabled, and only call `readForAuthorizedDownload` after policy and live-record checks. Blob endpoint restrictions alone do not prove that the configured container is private.

## File validation limits

- Allowed: PDF, DOCX, XLSX, PPTX, PNG/JPG, CSV, and plain text; ZIP archives, executables, scripts, macro-enabled Office formats, and unknown extensions are excluded.
- The office-file check verifies a bounded ZIP central directory and the expected Office document entry; it does not extract files or replace Defender malware scanning.
- Maximum request/file size: 25 MiB. Keep uploads buffered only within that limit; a future route should enforce streaming request-body limits before allocating the full body.
- Text documents must be valid UTF-8. Downloads must use attachment disposition and `X-Content-Type-Options: nosniff`; never render untrusted HTML or office content inline.
- Defender scan status is authoritative only when a future authenticated callback validates its source and object correlation. Missing or delayed results fail closed.

## Azure design and network choices

- Initial target: one development-only StorageV2 account in UK South, Hot LRS, one private container, HTTPS-only, anonymous blob access disabled, platform encryption, and least-privilege Microsoft Entra data access.
- Prefer managed identity if the selected host supports it. Hosting provider and its managed-identity/private-network features are unknown. If private endpoint support is unavailable, design a restricted endpoint/network policy only after the actual host's fixed egress addresses and threat model are known.
- Defender for Storage on-upload malware scanning and its server-side result/event handling must be configured and tested before any upload is made available.
- No shared account keys, public containers, long-lived SAS tokens, user-selected storage URLs, or direct client access to the Azure endpoint.
- Still undecided: subscription/resource group, hosting provider, scan cap, retention/deletion/legal hold, final network topology, quotas, alerting, and approved account-specific price.

## Retail estimate and tier comparison

The user supplied initial planning volume: 5 GB scanned/month, 10 GB average stored, 5 GB downloaded/month, about 500 uploads and 1,000 reads/month, and 25 MiB maximum file size. The following UK South retail list rates were read from Microsoft's Azure Retail Prices API on 2026-10-30; validate them in the account-specific calculator and subscription before relying on them.

| Cost component | Hot LRS | Cool LRS | Notes |
|---|---:|---:|---|
| 10 GB average stored | ~£0.145/month | ~£0.079/month | Published rates: £0.0145 and £0.0079 per GB-month. |
| 5 GB downloaded/retrieved | no Cool retrieval charge | ~£0.0415/month | Cool retrieval is £0.0083/GB; operation charges also apply. |
| 1,500 simple reads/writes | <£0.01/month | <£0.02/month | Approximate using listed Hot read/write rates; Cool reads/writes cost more. Exact operations depend on multipart/block and Defender behavior. |
| Defender Storage account | ~£7.37/month | ~£7.37/month | £0.0101/hour × assumed 730 hours; tier-independent account charge. |
| Malware scanning, 5 GB | ~£0.566/month | ~£0.566/month | £0.1132/GB scanned; additional storage reads/indexing and Event Grid charges may apply. |
| **Modeled subtotal** | **~£8.09/month** | **~£8.06/month** | Excludes network/egress, private endpoint, taxes, extra scan-related operations, and agreement-specific prices. Not a quote or spend authorization. |

Hot is the provisional choice for active project documents: Cool's storage saving is mostly offset at the given download volume, and Cool has higher retrieval/operation costs and minimum-retention/early-deletion charges. This comparison does not imply a retention policy. The Defender scan cap remains undecided. Microsoft documents that the cap can be exceeded within a confidence interval of up to 20 GB before scans stop, so it is not a strict bill ceiling. The application must fail closed if a scan result is missing or scanning is paused.

References:

- [Defender for Storage on-upload malware scanning](https://learn.microsoft.com/en-us/azure/defender-for-cloud/on-upload-malware-scanning)
- [Defender for Storage pricing and cost controls](https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-storage-introduction#pricing-and-cost-controls)
- [Prevent anonymous blob access](https://learn.microsoft.com/en-us/azure/storage/blobs/anonymous-read-access-prevent)
- [Authorize blob access with Microsoft Entra ID](https://learn.microsoft.com/en-us/azure/storage/blobs/authorize-access-azure-active-directory)
- [Azure Retail Prices API](https://learn.microsoft.com/en-us/rest/api/cost-management/retail-prices/azure-retail-prices)

## Provisioning and release checklist

- [ ] Obtain explicit owner approval for the exact development subscription, resource group, region, account, provider permissions, estimated monthly cost, Defender scan cap, and provisioning window.
- [ ] Confirm the hosting provider, managed identity support, fixed egress/private endpoint options, and target account identity.
- [ ] Approve retention, legal holds, deletion, quotas, allowed audience, malware incident response, and audit ownership with qualified reviewers.
- [ ] Review and approve the unapplied document metadata migration; verify it targets the original development branch and preserves existing metadata. Do not run it without separate approval.
- [ ] Provision the development-only account/container with anonymous access disabled, HTTPS-only, platform encryption, approved network controls, and least-privilege identity.
- [ ] Enable Defender malware scanning with an owner-reviewed cap and cost alerts. Configure authenticated scan-result handling and fail-closed behavior.
- [ ] Wire the adapter only in server-side code; implement request streaming limits, private metadata persistence, tenant authorization, audit events, safe attachment headers, cleanup/retention, and error monitoring.
- [ ] Pass isolated mock tests, schema validation, access-control tests, scan-callback tests, and approved staging tests before enabling any real upload.
- [ ] Do not enable client/freelancer uploads or downloads, or deploy, until all gates are approved and complete.
