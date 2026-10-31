import assert from "node:assert/strict";
import test from "node:test";
import {
  canIssueInvoice,
  calculateInvoiceAmount,
  isClientVisibleInvoiceStatus,
} from "../src/lib/invoice-workflow";

test("invoice amounts use exact GBP minor units and must be positive", () => {
  assert.equal(calculateInvoiceAmount("125.40"), "125.40");
  assert.equal(calculateInvoiceAmount("0"), null);
  assert.equal(calculateInvoiceAmount("-1.00"), null);
  assert.equal(calculateInvoiceAmount("1.001"), null);
  assert.equal(calculateInvoiceAmount("9999999999.99"), "9999999999.99");
});

test("only draft invoices can be issued", () => {
  assert.equal(canIssueInvoice("draft"), true);
  assert.equal(canIssueInvoice("issued"), false);
  assert.equal(canIssueInvoice("paid"), false);
  assert.equal(canIssueInvoice("void"), false);
});

test("clients can see issued and paid invoices but not drafts or void invoices", () => {
  assert.equal(isClientVisibleInvoiceStatus("issued"), true);
  assert.equal(isClientVisibleInvoiceStatus("paid"), true);
  assert.equal(isClientVisibleInvoiceStatus("draft"), false);
  assert.equal(isClientVisibleInvoiceStatus("void"), false);
  assert.equal(isClientVisibleInvoiceStatus("unknown"), false);
});
