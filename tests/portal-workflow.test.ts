import assert from "node:assert/strict";
import test from "node:test";
import {
  canTransitionQuoteRequest,
  getAllowedQuoteRequestTransitions,
  getDeliverableDecisionStatus,
  mayReceiveAssignment,
  maySubmitDeliverable,
  openQuoteRequestStatuses,
} from "../src/lib/portal-policy";
import { readJsonBody } from "../src/lib/request-json";
import { isTrustedRequestOrigin } from "../src/lib/request-origin";

test("only verified, approved freelancers can submit to an assigned project", () => {
  assert.equal(maySubmitDeliverable("freelancer", "approved", true, "assigned"), true);
  assert.equal(maySubmitDeliverable("freelancer", "pending", true, "assigned"), false);
  assert.equal(maySubmitDeliverable("freelancer", "approved", false, "assigned"), false);
  assert.equal(maySubmitDeliverable("freelancer", "approved", true, "unassigned"), false);
  assert.equal(maySubmitDeliverable("client", "approved", true, "assigned"), false);
});

test("only verified, approved freelancer accounts can receive assignments", () => {
  assert.equal(mayReceiveAssignment("freelancer", "approved", true), true);
  assert.equal(mayReceiveAssignment("freelancer", "pending", true), false);
  assert.equal(mayReceiveAssignment("freelancer", "approved", false), false);
  assert.equal(mayReceiveAssignment("client", "approved", true), false);
});

test("client review decisions only transition a submitted deliverable once", () => {
  assert.equal(getDeliverableDecisionStatus("submitted", "approve"), "approved");
  assert.equal(getDeliverableDecisionStatus("submitted", "request_changes"), "changes_requested");
  assert.equal(getDeliverableDecisionStatus("approved", "request_changes"), null);
  assert.equal(getDeliverableDecisionStatus("changes_requested", "approve"), null);
});

test("quotation request statuses follow the allowed forward-only workflow", () => {
  assert.deepEqual(openQuoteRequestStatuses, ["submitted", "in_review", "responded"]);
  assert.deepEqual(getAllowedQuoteRequestTransitions("submitted"), ["in_review", "closed"]);
  assert.equal(canTransitionQuoteRequest("submitted", "in_review"), true);
  assert.equal(canTransitionQuoteRequest("in_review", "responded"), true);
  assert.equal(canTransitionQuoteRequest("responded", "closed"), true);
  assert.equal(canTransitionQuoteRequest("closed", "in_review"), false);
  assert.equal(canTransitionQuoteRequest("submitted", "responded"), false);
  assert.deepEqual(getAllowedQuoteRequestTransitions("unknown"), []);
});

test("request origin must exactly match the configured site origin", () => {
  assert.equal(
    isTrustedRequestOrigin("https://portal.example.test", "https://portal.example.test"),
    true,
  );
  assert.equal(
    isTrustedRequestOrigin("https://attacker.example", "https://portal.example.test"),
    false,
  );
  assert.equal(
    isTrustedRequestOrigin("https://portal.example.test/path", "https://portal.example.test"),
    false,
  );
  assert.equal(isTrustedRequestOrigin(null, "https://portal.example.test"), false);
  assert.equal(isTrustedRequestOrigin("https://portal.example.test", undefined), false);
});

test("JSON request parsing rejects malformed and oversized bodies", async () => {
  const valid = await readJsonBody(new Request("https://portal.example.test/api", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ value: "ok" }),
  }));
  assert.deepEqual(valid, { ok: true, value: { value: "ok" } });

  const malformed = await readJsonBody(new Request("https://portal.example.test/api", {
    method: "POST",
    body: "{invalid",
  }));
  assert.deepEqual(malformed, { ok: false, status: 400 });

  const oversized = await readJsonBody(new Request("https://portal.example.test/api", {
    method: "POST",
    body: "x".repeat(100),
  }), 32);
  assert.deepEqual(oversized, { ok: false, status: 413 });
});
