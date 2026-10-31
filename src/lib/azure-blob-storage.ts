import {
  canDownloadProjectDocument,
  MAX_DOCUMENT_BYTES,
  verifyDocumentDownloadGrant,
  type DocumentAccessContext,
} from "./document-storage-policy";

export type PrivateDocumentStorage = {
  putQuarantined(key: string, bytes: Uint8Array): Promise<void>;
  readForAuthorizedDownload(key: string): Promise<Uint8Array>;
};

type AzureBlobStorageOptions = {
  accountEndpoint: string;
  privateContainer: string;
  getAccessToken: () => Promise<string>;
  fetchImplementation?: typeof fetch;
};

const AZURE_STORAGE_API_VERSION = "2023-11-03";

function validateBlobKey(key: string) {
  return (
    key.length > 0 &&
    key.length <= 512 &&
    /^[A-Za-z0-9][A-Za-z0-9/_-]*$/u.test(key) &&
    !key.split("/").some((segment) => segment === "." || segment === ".." || segment.length === 0)
  );
}

function createBlobUrl(accountEndpoint: string, container: string, key: string) {
  const endpoint = new URL(accountEndpoint);
  if (
    endpoint.protocol !== "https:" ||
    endpoint.username !== "" ||
    endpoint.password !== "" ||
    endpoint.port !== "" ||
    (endpoint.pathname !== "" && endpoint.pathname !== "/") ||
    endpoint.search !== "" ||
    endpoint.hash !== "" ||
    !endpoint.hostname.endsWith(".blob.core.windows.net")
  ) {
    throw new Error("Azure Blob Storage requires a trusted HTTPS Azure Storage endpoint.");
  }

  if (!/^(?=.{3,63}$)[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(container)) {
    throw new Error("Azure Blob Storage container name is invalid.");
  }

  if (!validateBlobKey(key)) {
    throw new Error("Azure Blob Storage object key is invalid.");
  }

  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  return `${endpoint.origin}/${container}/${encodedKey}`;
}

async function readBoundedBody(response: Response) {
  const declaredLength = response.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0 || parsedLength > MAX_DOCUMENT_BYTES) {
      await response.body?.cancel();
      throw new Error("Stored document exceeds the permitted download size.");
    }
  }

  if (!response.body) {
    throw new Error("Azure Blob Storage returned an empty response body.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    totalBytes += value.byteLength;
    if (totalBytes > MAX_DOCUMENT_BYTES) {
      await reader.cancel();
      throw new Error("Stored document exceeds the permitted download size.");
    }
    chunks.push(value);
  }

  const output = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output;
}

export function createAzureBlobStorage(options: AzureBlobStorageOptions): PrivateDocumentStorage {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  const headers = async () => {
    const accessToken = await options.getAccessToken();
    if (accessToken.length === 0 || /[\r\n]/u.test(accessToken)) {
      throw new Error("Azure Blob Storage access token is unavailable.");
    }
    return {
      authorization: `Bearer ${accessToken}`,
      "x-ms-date": new Date().toUTCString(),
      "x-ms-version": AZURE_STORAGE_API_VERSION,
    };
  };

  return {
    async putQuarantined(key, bytes) {
      if (bytes.byteLength === 0 || bytes.byteLength > MAX_DOCUMENT_BYTES) {
        throw new Error("Document size is outside the permitted range.");
      }
      if (!key.startsWith("quarantine/")) {
        throw new Error("New document uploads must use the quarantine prefix.");
      }
      const response = await fetchImplementation(createBlobUrl(options.accountEndpoint, options.privateContainer, key), {
        method: "PUT",
        headers: {
          ...(await headers()),
          "x-ms-blob-type": "BlockBlob",
          "content-type": "application/octet-stream",
          "content-length": String(bytes.byteLength),
        },
        body: Buffer.from(bytes),
        cache: "no-store",
        redirect: "error",
      });
      if (response.status !== 201) {
        throw new Error(`Azure Blob Storage upload failed with HTTP ${response.status}.`);
      }
    },

    async readForAuthorizedDownload(key) {
      const response = await fetchImplementation(createBlobUrl(options.accountEndpoint, options.privateContainer, key), {
        method: "GET",
        headers: await headers(),
        cache: "no-store",
        redirect: "error",
      });
      if (response.status !== 200) {
        await response.body?.cancel();
        throw new Error(`Azure Blob Storage download failed with HTTP ${response.status}.`);
      }
      return readBoundedBody(response);
    },
  };
}

export async function readAuthorizedProjectDocument(
  storage: PrivateDocumentStorage,
  request: {
    grant: string;
    grantSecret: Uint8Array;
    access: DocumentAccessContext;
    now?: number;
  },
) {
  const { access } = request;
  const grant = verifyDocumentDownloadGrant(
    request.grant,
    access.actor.id,
    request.grantSecret,
    request.now,
  );
  if (
    !canDownloadProjectDocument(access) ||
    !grant ||
    grant.documentId !== access.document.id
  ) {
    throw new Error("Document is unavailable.");
  }

  return storage.readForAuthorizedDownload(access.document.storageKey);
}
