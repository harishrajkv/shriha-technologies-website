import assert from "node:assert/strict";
import test from "node:test";
import { buildAuthSessionAuditData } from "../src/lib/auth-audit";

test("session creation audit data excludes session secrets and request metadata", () => {
  const session = {
    id: "session-id",
    userId: "user-id",
    token: "session-token",
    ipAddress: "192.0.2.1",
    userAgent: "browser",
  };

  assert.deepEqual(
    buildAuthSessionAuditData("created", session),
    {
      actorId: "user-id",
      action: "auth.session.created",
      entityType: "session",
      entityId: "session-id",
    },
  );
});

test("session deletion audit data identifies the deleted session", () => {
  assert.deepEqual(
    buildAuthSessionAuditData("deleted", { id: "session-id", userId: "user-id" }),
    {
      actorId: "user-id",
      action: "auth.session.deleted",
      entityType: "session",
      entityId: "session-id",
    },
  );
});
