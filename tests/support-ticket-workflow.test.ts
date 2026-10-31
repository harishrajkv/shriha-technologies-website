import assert from "node:assert/strict";
import test from "node:test";
import {
  canTransitionSupportTicket,
  getAdminSupportReplyStatus,
  getAllowedSupportTicketTransitions,
  getClientSupportReplyStatus,
} from "../src/lib/support-ticket-workflow";

test("support tickets follow controlled status transitions", () => {
  assert.deepEqual(getAllowedSupportTicketTransitions("open"), ["in_progress", "closed"]);
  assert.deepEqual(getAllowedSupportTicketTransitions("toString"), []);
  assert.equal(canTransitionSupportTicket("open", "in_progress"), true);
  assert.equal(canTransitionSupportTicket("closed", "resolved"), false);
  assert.equal(canTransitionSupportTicket("closed", "open"), true);
});

test("client replies reopen resolved tickets and cannot reply to closed tickets", () => {
  assert.equal(getClientSupportReplyStatus("open"), "open");
  assert.equal(getClientSupportReplyStatus("in_progress"), "in_progress");
  assert.equal(getClientSupportReplyStatus("resolved"), "open");
  assert.equal(getClientSupportReplyStatus("closed"), null);
});

test("administrator replies move active tickets into progress and reject closed tickets", () => {
  assert.equal(getAdminSupportReplyStatus("open"), "in_progress");
  assert.equal(getAdminSupportReplyStatus("resolved"), "in_progress");
  assert.equal(getAdminSupportReplyStatus("in_progress"), "in_progress");
  assert.equal(getAdminSupportReplyStatus("closed"), null);
});
