import type { PrivateDocumentStorage } from "../../src/lib/azure-blob-storage";

export class MockDocumentStorage implements PrivateDocumentStorage {
  private readonly objects = new Map<string, Uint8Array>();

  async putQuarantined(key: string, bytes: Uint8Array) {
    if (!key.startsWith("quarantine/")) {
      throw new Error("New document uploads must use the quarantine prefix.");
    }
    this.objects.set(key, Uint8Array.from(bytes));
  }

  async readForAuthorizedDownload(key: string) {
    const bytes = this.objects.get(key);
    if (!bytes) {
      throw new Error("Mock document does not exist.");
    }
    return Uint8Array.from(bytes);
  }
}
