import assert from "node:assert/strict";
import test from "node:test";
import {
  canDownloadProjectDocument,
  DOCUMENT_DOWNLOAD_GRANT_TTL_MS,
  getDocumentScanStatus,
  issueDocumentDownloadGrant,
  MAX_DOCUMENT_BYTES,
  validateDocumentUpload,
  verifyDocumentDownloadGrant,
} from "../src/lib/document-storage-policy";

const pdf = Buffer.from("%PDF-1.7\nsynthetic document");

function createPng() {
  const png = Buffer.alloc(45);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(png, 0);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12);
  png.writeUInt32BE(1, 16);
  png.writeUInt32BE(1, 20);
  png.writeUInt32BE(0, 33);
  png.write("IEND", 37);
  return png;
}

function createStoredZip(entries: string[]) {
  const localRecords: Buffer[] = [];
  const centralRecords: Buffer[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const fileName = Buffer.from(entry);
    const contents = Buffer.from("synthetic office content");
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt32LE(0, 14);
    localHeader.writeUInt32LE(contents.length, 18);
    localHeader.writeUInt32LE(contents.length, 22);
    localHeader.writeUInt16LE(fileName.length, 26);
    localRecords.push(localHeader, fileName, contents);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt32LE(0, 16);
    centralHeader.writeUInt32LE(contents.length, 20);
    centralHeader.writeUInt32LE(contents.length, 24);
    centralHeader.writeUInt16LE(fileName.length, 28);
    centralHeader.writeUInt32LE(localOffset, 42);
    centralRecords.push(centralHeader, fileName);
    localOffset += localHeader.length + fileName.length + contents.length;
  }

  const local = Buffer.concat(localRecords);
  const central = Buffer.concat(centralRecords);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(central.length, 12);
  endRecord.writeUInt32LE(local.length, 16);
  return Buffer.concat([local, central, endRecord]);
}

test("document uploads accept matching signatures and compute a digest", () => {
  const result = validateDocumentUpload("brief.pdf", "application/pdf", pdf);
  assert.ok(result);
  assert.equal(result.byteSize, pdf.byteLength);
  assert.match(result.sha256, /^[a-f0-9]{64}$/u);
  assert.equal(validateDocumentUpload("logo.png", "image/png", createPng())?.contentType, "image/png");
  assert.equal(
    validateDocumentUpload("photo.jpg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 0x00, 0xff, 0xd9]))?.contentType,
    "image/jpeg",
  );
  assert.equal(validateDocumentUpload("notes.txt", "text/plain", Buffer.from("safe text"))?.contentType, "text/plain");
  assert.equal(validateDocumentUpload("list.csv", "text/csv", Buffer.from("name,amount\nitem,1"))?.contentType, "text/csv");
  assert.deepEqual(
    validateDocumentUpload("report.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", createStoredZip([
      "[Content_Types].xml",
      "word/document.xml",
    ]))?.contentType,
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
});

test("document validation rejects mismatched, unsafe, oversized and invalid content", () => {
  assert.equal(validateDocumentUpload("../brief.pdf", "application/pdf", pdf), null);
  assert.equal(validateDocumentUpload("brief.exe", "application/pdf", pdf), null);
  assert.equal(validateDocumentUpload("brief.pdf", "text/plain", pdf), null);
  assert.equal(validateDocumentUpload("brief.pdf", "application/pdf", Buffer.from("not a PDF")), null);
  assert.equal(validateDocumentUpload("logo.png", "image/png", Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), null);
  assert.equal(validateDocumentUpload("photo.jpg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff])), null);
  assert.equal(validateDocumentUpload("archive.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", createStoredZip([
    "[Content_Types].xml",
    "xl/workbook.xml",
  ])), null);
  assert.equal(validateDocumentUpload("docm.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", createStoredZip([
    "[Content_Types].xml",
    "word/document.xml",
    "word/vbaProject.bin",
  ])), null);
  assert.equal(validateDocumentUpload("script.txt", "text/plain", Buffer.from([0x00, 0xff])), null);
  assert.equal(
    validateDocumentUpload("huge.pdf", "application/pdf", Buffer.alloc(MAX_DOCUMENT_BYTES + 1)),
    null,
  );
});

test("document scan state changes fail closed and accept only the first result", () => {
  assert.equal(getDocumentScanStatus("pending_scan", "clean"), "clean");
  assert.equal(getDocumentScanStatus("pending_scan", "malicious"), "quarantined");
  assert.equal(getDocumentScanStatus("pending_scan", "error"), "scan_failed");
  assert.equal(getDocumentScanStatus("scan_failed", "clean"), null);
  assert.equal(getDocumentScanStatus("quarantined", "clean"), null);
});

test("document downloads require a clean scan and tenant, assignment or MFA authorization", () => {
  const document = {
    id: "document-1",
    storageKey: "opaque-storage-key",
    status: "clean",
    audience: "project_members",
    projectClientId: "client-1",
    organizationId: "org-1",
    assignedFreelancerIds: ["freelancer-1"],
  };
  const actor = {
    id: "client-1",
    role: "client",
    emailVerified: true,
    approvalStatus: "approved",
    organizationIds: ["org-1"],
    adminMfaVerified: false,
  };

  assert.equal(canDownloadProjectDocument({ document, actor }), true);
  assert.equal(canDownloadProjectDocument({ document, actor: { ...actor, organizationIds: ["org-2"] } }), false);
  assert.equal(canDownloadProjectDocument({ document: { ...document, status: "pending_scan" }, actor }), false);
  assert.equal(canDownloadProjectDocument({ document: { ...document, audience: "admin_only" }, actor }), false);
  assert.equal(
    canDownloadProjectDocument({
      document,
      actor: { ...actor, id: "freelancer-1", role: "freelancer", organizationIds: [] },
    }),
    true,
  );
  assert.equal(
    canDownloadProjectDocument({
      document,
      actor: { ...actor, id: "freelancer-2", role: "freelancer", organizationIds: [] },
    }),
    false,
  );
  assert.equal(
    canDownloadProjectDocument({
      document,
      actor: { ...actor, role: "admin", adminMfaVerified: false },
    }),
    false,
  );
  assert.equal(
    canDownloadProjectDocument({
      document,
      actor: { ...actor, role: "admin", adminMfaVerified: true },
    }),
    true,
  );
});

test("short-lived download grants are signed, actor-bound and expire", () => {
  const secret = Buffer.alloc(32, 7);
  const issuedAt = 1_800_000_000_000;
  const grant = issueDocumentDownloadGrant("document-1", "client-1", secret, issuedAt);

  assert.deepEqual(verifyDocumentDownloadGrant(grant, "client-1", secret, issuedAt), {
    documentId: "document-1",
    expiresAt: issuedAt + DOCUMENT_DOWNLOAD_GRANT_TTL_MS,
  });
  assert.equal(verifyDocumentDownloadGrant(grant, "client-2", secret, issuedAt), null);
  assert.equal(verifyDocumentDownloadGrant(grant, "client-1", secret, issuedAt + DOCUMENT_DOWNLOAD_GRANT_TTL_MS), null);
  assert.equal(verifyDocumentDownloadGrant(`${grant}x`, "client-1", secret, issuedAt), null);
  assert.throws(() => issueDocumentDownloadGrant("document-1", "client-1", Buffer.alloc(16), issuedAt));
});
