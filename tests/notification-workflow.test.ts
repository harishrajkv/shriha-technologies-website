import assert from "node:assert/strict";
import test from "node:test";
import {
  canTransitionNotification,
  decideNotificationFailure,
  getNotificationRetryAt,
  getNotificationTemplate,
  logNotificationState,
  parseRetryAfter,
} from "../src/lib/notification-workflow";

test("notification templates are generic and direct users to sign in", () => {
  const template = getNotificationTemplate("invoice_issued");
  assert.ok(template);
  assert.equal(template.subject, "An invoice is ready to review");
  assert.match(template.text, /sign in using your usual portal address/iu);
  assert.equal(getNotificationTemplate("toString"), null);
});

test("retry-after supports bounded seconds and HTTP dates", () => {
  assert.equal(parseRetryAfter("120", 1_000), 120_000);
  assert.equal(parseRetryAfter("Thu, 01 Jan 1970 00:00:11 GMT", 1_000), 10_000);
  assert.equal(parseRetryAfter("-1", 1_000), null);
  assert.equal(parseRetryAfter("not-a-date", 1_000), null);
  assert.equal(parseRetryAfter("999999", 1_000), 86_400_000);
});

test("notification retry delay uses bounded exponential backoff", () => {
  assert.equal(getNotificationRetryAt(1, 100), 30_100);
  assert.equal(getNotificationRetryAt(2, 100), 60_100);
  assert.equal(getNotificationRetryAt(99, 100), 21_600_100);
  assert.equal(getNotificationRetryAt(1, 100, 1_000), 30_100);
  assert.equal(getNotificationRetryAt(1, 100, 10 * 60 * 60 * 1_000), 36_000_100);
});

test("only known non-delivery failures are automatically retried", () => {
  assert.deepEqual(decideNotificationFailure({ phase: "token", kind: "network" }, 1, 100), {
    status: "retry_wait",
    nextAttemptAt: 30_100,
    errorCode: "token_network_error",
  });
  assert.deepEqual(decideNotificationFailure({
    phase: "send",
    kind: "http",
    statusCode: 429,
    retryAfterMs: 120_000,
  }, 1, 100), {
    status: "retry_wait",
    nextAttemptAt: 120_100,
    errorCode: "http_429",
  });
  assert.equal(decideNotificationFailure({ phase: "send", kind: "network" }, 1, 100).status, "delivery_unknown");
  assert.equal(decideNotificationFailure({ phase: "send", kind: "http", statusCode: 503 }, 1, 100).status, "delivery_unknown");
  assert.equal(decideNotificationFailure({ phase: "send", kind: "http", statusCode: 403 }, 1, 100).status, "failed");
  assert.equal(decideNotificationFailure({ phase: "token", kind: "http", statusCode: 503 }, 5, 100).status, "failed");
});

test("notification delivery transitions prevent duplicate sends after ambiguous results", () => {
  assert.equal(canTransitionNotification("queued", "sending"), true);
  assert.equal(canTransitionNotification("sending", "sent"), true);
  assert.equal(canTransitionNotification("sending", "delivery_unknown"), true);
  assert.equal(canTransitionNotification("delivery_unknown", "sending"), false);
  assert.equal(canTransitionNotification("sent", "sending"), false);
  assert.equal(canTransitionNotification("prototype", "sending"), false);
  assert.equal(canTransitionNotification("toString", "sending"), false);
});

test("notification logs include state identifiers but exclude recipient and message data", () => {
  const entries: unknown[] = [];
  const logger = {
    info: (fields: unknown) => entries.push(fields),
    warn: (fields: unknown) => entries.push(fields),
  };
  logNotificationState(logger, {
    eventId: "outbox-1",
    eventType: "support_reply",
    status: "delivery_unknown",
    attemptCount: 1,
    errorCode: "delivery_network_error",
  });
  assert.deepEqual(entries, [{
    eventId: "outbox-1",
    eventType: "support_reply",
    status: "delivery_unknown",
    attemptCount: 1,
    errorCode: "delivery_network_error",
  }]);
});
