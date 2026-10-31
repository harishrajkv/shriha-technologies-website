import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const MAX_DOCUMENT_BYTES = 25 * 1024 * 1024;
export const DOCUMENT_DOWNLOAD_GRANT_TTL_MS = 60_000;

const officeMimeTypes = {
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

const allowedTypes = {
  pdf: { contentType: "application/pdf" },
  docx: { contentType: officeMimeTypes.docx, requiredEntry: "word/document.xml" },
  xlsx: { contentType: officeMimeTypes.xlsx, requiredEntry: "xl/workbook.xml" },
  pptx: { contentType: officeMimeTypes.pptx, requiredEntry: "ppt/presentation.xml" },
  png: { contentType: "image/png" },
  jpg: { contentType: "image/jpeg" },
  jpeg: { contentType: "image/jpeg" },
  csv: { contentType: "text/csv" },
  txt: { contentType: "text/plain" },
} as const;

export type DocumentAudience = "project_members" | "client" | "freelancer" | "admin_only";
export type DocumentScanStatus = "pending_scan" | "clean" | "quarantined" | "scan_failed";

export type ValidatedDocument = {
  contentType: string;
  byteSize: number;
  sha256: string;
};

function isValidOfficeArchive(bytes: Buffer, requiredEntry: string) {
  const minimumEndRecordSize = 22;
  const maximumCommentLength = 65_535;
  const searchStart = Math.max(0, bytes.length - minimumEndRecordSize - maximumCommentLength);
  let endRecordOffset = -1;

  for (let offset = bytes.length - minimumEndRecordSize; offset >= searchStart; offset -= 1) {
    if (
      bytes.readUInt32LE(offset) === 0x06054b50 &&
      offset + minimumEndRecordSize + bytes.readUInt16LE(offset + 20) === bytes.length
    ) {
      endRecordOffset = offset;
      break;
    }
  }

  if (endRecordOffset < 0) {
    return false;
  }

  const diskNumber = bytes.readUInt16LE(endRecordOffset + 4);
  const centralDirectoryDisk = bytes.readUInt16LE(endRecordOffset + 6);
  const entryCount = bytes.readUInt16LE(endRecordOffset + 10);
  const centralDirectorySize = bytes.readUInt32LE(endRecordOffset + 12);
  const centralDirectoryOffset = bytes.readUInt32LE(endRecordOffset + 16);
  const maxOfficeEntries = 2_048;
  const maxUncompressedOfficeBytes = 100 * 1024 * 1024;

  if (
    diskNumber !== 0 ||
    centralDirectoryDisk !== 0 ||
    entryCount === 0 ||
    entryCount > maxOfficeEntries ||
    entryCount === 0xffff ||
    centralDirectorySize === 0xffffffff ||
    centralDirectoryOffset === 0xffffffff ||
    centralDirectoryOffset + centralDirectorySize > endRecordOffset
  ) {
    return false;
  }

  const entries = new Set<string>();
  let totalUncompressedBytes = 0;
  let offset = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > centralDirectoryOffset + centralDirectorySize) {
      return false;
    }
    if (bytes.readUInt32LE(offset) !== 0x02014b50) {
      return false;
    }

    const flags = bytes.readUInt16LE(offset + 8);
    const compressedSize = bytes.readUInt32LE(offset + 20);
    const uncompressedSize = bytes.readUInt32LE(offset + 24);
    const fileNameLength = bytes.readUInt16LE(offset + 28);
    const extraLength = bytes.readUInt16LE(offset + 30);
    const commentLength = bytes.readUInt16LE(offset + 32);
    const diskStart = bytes.readUInt16LE(offset + 34);
    const localHeaderOffset = bytes.readUInt32LE(offset + 42);
    const entryLength = 46 + fileNameLength + extraLength + commentLength;

    if (
      (flags & 0x0001) !== 0 ||
      compressedSize === 0xffffffff ||
      uncompressedSize === 0xffffffff ||
      diskStart !== 0 ||
      localHeaderOffset === 0xffffffff ||
      offset + entryLength > centralDirectoryOffset + centralDirectorySize
    ) {
      return false;
    }

    totalUncompressedBytes += uncompressedSize;
    if (totalUncompressedBytes > maxUncompressedOfficeBytes) {
      return false;
    }

    entries.add(bytes.toString("utf8", offset + 46, offset + 46 + fileNameLength));
    offset += entryLength;
  }

  return (
    offset === centralDirectoryOffset + centralDirectorySize &&
    entries.has("[Content_Types].xml") &&
    entries.has(requiredEntry) &&
    ![...entries].some((entry) =>
      /(?:^|\/)(?:vbaProject\.bin|activeX|embeddings)(?:\/|$)/iu.test(entry),
    )
  );
}

function hasExpectedSignature(extension: keyof typeof allowedTypes, bytes: Buffer) {
  switch (extension) {
    case "pdf":
      return bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-";
    case "png":
      return (
        bytes.length >= 45 &&
        bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
        bytes.readUInt32BE(8) === 13 &&
        bytes.subarray(12, 16).toString("ascii") === "IHDR" &&
        bytes.readUInt32BE(16) > 0 &&
        bytes.readUInt32BE(20) > 0 &&
        bytes.readUInt32BE(bytes.length - 12) === 0 &&
        bytes.subarray(bytes.length - 8, bytes.length - 4).toString("ascii") === "IEND"
      );
    case "jpg":
    case "jpeg":
      return (
        bytes.length >= 5 &&
        bytes[0] === 0xff &&
        bytes[1] === 0xd8 &&
        bytes[2] === 0xff &&
        bytes[bytes.length - 2] === 0xff &&
        bytes[bytes.length - 1] === 0xd9
      );
    case "docx":
    case "xlsx":
    case "pptx":
      return bytes.length >= 4 && bytes.readUInt32LE(0) === 0x04034b50 &&
        isValidOfficeArchive(bytes, allowedTypes[extension].requiredEntry);
    case "csv":
    case "txt":
      try {
        const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(text);
      } catch {
        return false;
      }
  }
}

export function validateDocumentUpload(
  fileName: string,
  declaredContentType: string,
  input: Uint8Array,
): ValidatedDocument | null {
  if (
    fileName.length === 0 ||
    fileName.length > 255 ||
    /[\\/\u0000-\u001f\u007f]/u.test(fileName) ||
    input.byteLength === 0 ||
    input.byteLength > MAX_DOCUMENT_BYTES
  ) {
    return null;
  }

  const extension = fileName.split(".").at(-1)?.toLowerCase();
  if (!extension || !Object.hasOwn(allowedTypes, extension)) {
    return null;
  }

  const normalizedType = declaredContentType.split(";")[0]?.trim().toLowerCase();
  const expectedType = allowedTypes[extension as keyof typeof allowedTypes].contentType;
  if (normalizedType !== expectedType) {
    return null;
  }

  const bytes = Buffer.from(input);
  if (!hasExpectedSignature(extension as keyof typeof allowedTypes, bytes)) {
    return null;
  }

  return {
    contentType: expectedType,
    byteSize: bytes.byteLength,
    sha256: createHash("sha256").update(bytes).digest("hex"),
  };
}

export function getDocumentScanStatus(
  currentStatus: string,
  verdict: "clean" | "malicious" | "error",
): DocumentScanStatus | null {
  if (currentStatus !== "pending_scan") {
    return null;
  }
  if (verdict === "clean") {
    return "clean";
  }
  return verdict === "malicious" ? "quarantined" : "scan_failed";
}

export type DocumentAccessContext = {
  document: {
    id: string;
    storageKey: string;
    status: string;
    audience: string;
    projectClientId: string;
    organizationId: string;
    assignedFreelancerIds: readonly string[];
  };
  actor: {
    id: string;
    role: string;
    emailVerified: boolean;
    approvalStatus: string;
    organizationIds: readonly string[];
    adminMfaVerified: boolean;
  };
};

export function canDownloadProjectDocument(context: DocumentAccessContext) {
  const { actor, document } = context;
  if (document.status !== "clean" || !actor.emailVerified) {
    return false;
  }

  if (actor.role === "admin") {
    return actor.adminMfaVerified;
  }

  if (document.audience === "admin_only") {
    return false;
  }

  if (actor.role === "client") {
    return (
      (document.audience === "project_members" || document.audience === "client") &&
      document.projectClientId !== "" &&
      actor.organizationIds.includes(document.organizationId)
    );
  }

  if (actor.role === "freelancer") {
    return (
      actor.approvalStatus === "approved" &&
      (document.audience === "project_members" || document.audience === "freelancer") &&
      document.assignedFreelancerIds.includes(actor.id)
    );
  }

  return false;
}

type DownloadGrantPayload = {
  version: 1;
  documentId: string;
  actorId: string;
  expiresAt: number;
  nonce: string;
};

function signPayload(payload: string, secret: Uint8Array) {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function issueDocumentDownloadGrant(
  documentId: string,
  actorId: string,
  secret: Uint8Array,
  now = Date.now(),
) {
  if (documentId.length === 0 || actorId.length === 0 || secret.byteLength < 32) {
    throw new Error("Document download grants require identifiers and a 32-byte signing key.");
  }

  const payload: DownloadGrantPayload = {
    version: 1,
    documentId,
    actorId,
    expiresAt: now + DOCUMENT_DOWNLOAD_GRANT_TTL_MS,
    nonce: randomBytes(16).toString("base64url"),
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${signPayload(encoded, secret)}`;
}

export function verifyDocumentDownloadGrant(
  token: string,
  expectedActorId: string,
  secret: Uint8Array,
  now = Date.now(),
) {
  if (secret.byteLength < 32 || token.length > 2_048) {
    return null;
  }

  const [encoded, suppliedSignature, extra] = token.split(".");
  if (!encoded || !suppliedSignature || extra !== undefined) {
    return null;
  }

  const expectedSignature = Buffer.from(signPayload(encoded, secret), "base64url");
  const actualSignature = Buffer.from(suppliedSignature, "base64url");
  if (
    actualSignature.byteLength !== expectedSignature.byteLength ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    return null;
  }

  let payload: unknown;
  try {
    payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (
    typeof payload !== "object" ||
    payload === null ||
    !("version" in payload) ||
    !("documentId" in payload) ||
    !("actorId" in payload) ||
    !("expiresAt" in payload) ||
    !("nonce" in payload) ||
    payload.version !== 1 ||
    typeof payload.documentId !== "string" ||
    typeof payload.actorId !== "string" ||
    typeof payload.expiresAt !== "number" ||
    typeof payload.nonce !== "string" ||
    payload.actorId !== expectedActorId ||
    payload.expiresAt <= now
  ) {
    return null;
  }

  return { documentId: payload.documentId, expiresAt: payload.expiresAt };
}
