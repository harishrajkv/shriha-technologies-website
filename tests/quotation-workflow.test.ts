import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateQuotationAmounts,
  canIssueQuotation,
  getQuotationDecisionStatus,
} from "../src/lib/quotation-workflow";

test("quotation calculations use exact minor units for line and total amounts", () => {
  assert.deepEqual(
    calculateQuotationAmounts([
      { quantity: 3, unitPrice: "12.34" },
      { quantity: 2, unitPrice: "0.05" },
    ]),
    { lineTotals: ["37.02", "0.10"], total: "37.12" },
  );
  assert.deepEqual(
    calculateQuotationAmounts([{ quantity: 1, unitPrice: "0" }]),
    { lineTotals: ["0.00"], total: "0.00" },
  );
});

test("quotation pricing rejects invalid precision, quantities, and decimal overflow", () => {
  assert.equal(calculateQuotationAmounts([{ quantity: 1, unitPrice: "-1.00" }]), null);
  assert.equal(calculateQuotationAmounts([{ quantity: 1, unitPrice: "1.001" }]), null);
  assert.equal(calculateQuotationAmounts([{ quantity: 0, unitPrice: "1.00" }]), null);
  assert.equal(
    calculateQuotationAmounts([{ quantity: 10_000, unitPrice: "9999999999.99" }]),
    null,
  );
});

test("only open quote requests can receive offers", () => {
  assert.equal(canIssueQuotation("submitted"), true);
  assert.equal(canIssueQuotation("in_review"), true);
  assert.equal(canIssueQuotation("responded"), true);
  assert.equal(canIssueQuotation("closed"), false);
});

test("clients can decide only once on an offered quotation", () => {
  assert.equal(getQuotationDecisionStatus("offered", "accept"), "accepted");
  assert.equal(getQuotationDecisionStatus("offered", "reject"), "rejected");
  assert.equal(getQuotationDecisionStatus("accepted", "reject"), null);
  assert.equal(getQuotationDecisionStatus("superseded", "accept"), null);
});
