import assert from "node:assert/strict";
import test from "node:test";
import {
  createAzureBlobStorage,
  readAuthorizedProjectDocument,
} from "../src/lib/azure-blob-storage";
import { MockDocumentStorage } from "./mocks/mock-document-storage";
import { issueDocumentDownloadGrant } from "../src/lib/document-storage-policy";

const endpoint = "https://example.blob.core.windows.net";

test("Azure adapter uploads only to a private object endpoint with server-provided authorization", async () => {
  let observedRequest: { url: string; init?: RequestInit } | undefined;
  const storage = createAzureBlobStorage({
    accountEndpoint: endpoint,
    privateContainer: "project-documents",
    getAccessToken: async () => "synthetic-token",
    fetchImplementation: async (input, init) => {
      observedRequest = { url: String(input), init };
      return new Response(null, { status: 201 });
    },
  });

  await storage.putQuarantined("quarantine/project-1/document-1", Uint8Array.from([1, 2, 3]));
  assert.equal(observedRequest?.url, `${endpoint}/project-documents/quarantine/project-1/document-1`);
  assert.equal(observedRequest?.init?.method, "PUT");
  assert.equal(new Headers(observedRequest?.init?.headers).get("authorization"), "Bearer synthetic-token");
  assert.equal(new Headers(observedRequest?.init?.headers).get("x-ms-blob-type"), "BlockBlob");
  assert.equal(new Headers(observedRequest?.init?.headers).get("content-type"), "application/octet-stream");
});

test("Azure adapter rejects insecure endpoints, unsafe keys and non-success responses", async () => {
  const insecureStorage = createAzureBlobStorage({
      accountEndpoint: "http://example.blob.core.windows.net",
      privateContainer: "project-documents",
      getAccessToken: async () => "synthetic-token",
      fetchImplementation: fetch,
    });
  await assert.rejects(
    insecureStorage.putQuarantined("quarantine/document-1", Uint8Array.from([1])),
    /trusted HTTPS/u,
  );

  const storage = createAzureBlobStorage({
    accountEndpoint: endpoint,
    privateContainer: "project-documents",
    getAccessToken: async () => "synthetic-token",
    fetchImplementation: async () => new Response("sensitive provider detail", { status: 403 }),
  });
  await assert.rejects(
    storage.putQuarantined("quarantine/../document-1", Uint8Array.from([1])),
    /object key is invalid/u,
  );
  await assert.rejects(
    storage.putQuarantined("quarantine/document-1", Uint8Array.from([1])),
    /HTTP 403/u,
  );
});

test("Azure adapter bounds private downloads and reports provider errors without response bodies", async () => {
  const storage = createAzureBlobStorage({
    accountEndpoint: endpoint,
    privateContainer: "project-documents",
    getAccessToken: async () => "synthetic-token",
    fetchImplementation: async () => new Response(Uint8Array.from([1, 2, 3]), { status: 200 }),
  });
  assert.deepEqual(
    await storage.readForAuthorizedDownload("quarantine/project-1/document-1"),
    Uint8Array.from([1, 2, 3]),
  );

  const denied = createAzureBlobStorage({
    accountEndpoint: endpoint,
    privateContainer: "project-documents",
    getAccessToken: async () => "synthetic-token",
    fetchImplementation: async () => new Response("provider secret", { status: 403 }),
  });
  await assert.rejects(denied.readForAuthorizedDownload("quarantine/project-1/document-1"), (error: Error) => {
    assert.match(error.message, /HTTP 403/u);
    assert.doesNotMatch(error.message, /provider secret/u);
    return true;
  });
});

test("mock storage isolates and copies stored document bytes", async () => {
  const storage = new MockDocumentStorage();
  const original = Uint8Array.from([1, 2, 3]);
  await storage.putQuarantined("quarantine/document-1", original);
  original[0] = 9;
  const downloaded = await storage.readForAuthorizedDownload("quarantine/document-1");
  assert.deepEqual(downloaded, Uint8Array.from([1, 2, 3]));
  downloaded[1] = 9;
  assert.deepEqual(
    await storage.readForAuthorizedDownload("quarantine/document-1"),
    Uint8Array.from([1, 2, 3]),
  );
  await assert.rejects(storage.readForAuthorizedDownload("missing"));
});

test("authorized reads require a fresh actor-bound grant and current clean tenant access", async () => {
  const storage = new MockDocumentStorage();
  await storage.putQuarantined("quarantine/opaque-storage-key", Uint8Array.from([1, 2, 3]));
  const secret = Buffer.alloc(32, 9);
  const now = 1_800_000_000_000;
  const access = {
    document: {
      id: "document-1",
      storageKey: "quarantine/opaque-storage-key",
      status: "clean",
      audience: "project_members",
      projectClientId: "client-1",
      organizationId: "org-1",
      assignedFreelancerIds: [],
    },
    actor: {
      id: "client-1",
      role: "client",
      emailVerified: true,
      approvalStatus: "approved",
      organizationIds: ["org-1"],
      adminMfaVerified: false,
    },
  };
  const grant = issueDocumentDownloadGrant("document-1", "client-1", secret, now);
  const request = {
    grant,
    grantSecret: secret,
    access,
    now,
  };

  assert.deepEqual(
    await readAuthorizedProjectDocument(storage, request),
    Uint8Array.from([1, 2, 3]),
  );
  await assert.rejects(
    readAuthorizedProjectDocument(storage, {
      ...request,
      access: { ...access, document: { ...access.document, id: "document-2" } },
    }),
    /unavailable/u,
  );
  await assert.rejects(
    readAuthorizedProjectDocument(storage, {
      ...request,
      access: { ...access, document: { ...access.document, status: "pending_scan" } },
    }),
    /unavailable/u,
  );
  await assert.rejects(
    readAuthorizedProjectDocument(storage, {
      ...request,
      access: { ...access, actor: { ...access.actor, organizationIds: ["other-org"] } },
    }),
    /unavailable/u,
  );
  await assert.rejects(
    readAuthorizedProjectDocument(storage, { ...request, now: now + 60_000 }),
    /unavailable/u,
  );
});
