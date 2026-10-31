import assert from "node:assert/strict";
import test from "node:test";
import {
  deliverNextNotification,
  type ClaimedNotification,
  type NotificationOutboxStore,
  type NotificationSender,
} from "../src/lib/notification-outbox-worker";
import type { NotificationLogEntry } from "../src/lib/notification-workflow";

class MockOutbox implements NotificationOutboxStore {
  outcome: { status: string; details?: unknown } | null = null;
  notification: ClaimedNotification | null = {
    id: "outbox-1",
    eventType: "quotation_ready",
    recipientEmail: "synthetic@example.test",
    attemptCount: 1,
  };

  async claimNextDue() {
    const claimed = this.notification;
    this.notification = null;
    return claimed;
  }
  async markSent(id: string, sentAt: number) {
    this.outcome = { status: "sent", details: { id, sentAt } };
  }
  async scheduleRetry(id: string, nextAttemptAt: number, errorCode: string) {
    this.outcome = { status: "retry_wait", details: { id, nextAttemptAt, errorCode } };
  }
  async markFailed(id: string, errorCode: string) {
    this.outcome = { status: "failed", details: { id, errorCode } };
  }
  async markDeliveryUnknown(id: string, errorCode: string) {
    this.outcome = { status: "delivery_unknown", details: { id, errorCode } };
  }
}

function createLogger(entries: NotificationLogEntry[]) {
  return {
    info: (entry: NotificationLogEntry) => entries.push(entry),
    warn: (entry: NotificationLogEntry) => entries.push(entry),
  };
}

test("notification outbox marks accepted Graph transport results sent", async () => {
  const store = new MockOutbox();
  const logEntries: NotificationLogEntry[] = [];
  let sentRecipient = "";
  const sender: NotificationSender = {
    send: async (recipient, message) => {
      sentRecipient = recipient;
      assert.match(message.subject, /quotation/iu);
      return { kind: "accepted" };
    },
  };

  assert.equal(await deliverNextNotification(store, sender, createLogger(logEntries), 100), "sent");
  assert.equal(sentRecipient, "synthetic@example.test");
  assert.deepEqual(store.outcome, { status: "sent", details: { id: "outbox-1", sentAt: 100 } });
  assert.equal("recipientEmail" in logEntries[0], false);
});

test("notification outbox schedules only an explicit Graph throttle for retry", async () => {
  const store = new MockOutbox();
  const sender: NotificationSender = {
    send: async () => ({
      kind: "rejected",
      failure: { phase: "send", kind: "http", statusCode: 429, retryAfterMs: 120_000 },
    }),
  };

  assert.equal(await deliverNextNotification(store, sender, createLogger([]), 100), "retry_wait");
  assert.deepEqual(store.outcome, {
    status: "retry_wait",
    details: { id: "outbox-1", nextAttemptAt: 120_100, errorCode: "http_429" },
  });
});

test("notification outbox never retries an ambiguous send result automatically", async () => {
  const store = new MockOutbox();
  let sendCount = 0;
  const sender: NotificationSender = {
    send: async () => {
      sendCount += 1;
      throw new Error("transport failure detail");
    },
  };
  const logEntries: NotificationLogEntry[] = [];

  assert.equal(await deliverNextNotification(store, sender, createLogger(logEntries), 100), "delivery_unknown");
  assert.equal(sendCount, 1);
  assert.equal(store.outcome?.status, "delivery_unknown");
  assert.equal(logEntries[0].errorCode, "delivery_network_error");
});

test("notification outbox rejects unknown event types without sending", async () => {
  const store = new MockOutbox();
  store.notification = { ...store.notification!, eventType: "unknown-event" };
  let sendCount = 0;
  const sender: NotificationSender = {
    send: async () => {
      sendCount += 1;
      return { kind: "accepted" };
    },
  };

  assert.equal(await deliverNextNotification(store, sender, createLogger([]), 100), "failed");
  assert.equal(sendCount, 0);
  assert.equal(store.outcome?.status, "failed");
});

test("notification outbox returns empty without invoking sender when no row is due", async () => {
  const store = new MockOutbox();
  store.notification = null;
  let sendCount = 0;
  const sender: NotificationSender = {
    send: async () => {
      sendCount += 1;
      return { kind: "accepted" };
    },
  };

  assert.equal(await deliverNextNotification(store, sender, createLogger([]), 100), "empty");
  assert.equal(sendCount, 0);
});
