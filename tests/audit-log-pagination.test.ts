import assert from "node:assert/strict";
import test from "node:test";
import { parseAuditPageNumber } from "../src/lib/audit-log-pagination";

test("audit pagination accepts positive integer pages", () => {
  assert.equal(parseAuditPageNumber("1"), 1);
  assert.equal(parseAuditPageNumber("25"), 25);
});

test("audit pagination safely defaults malformed or unsafe page values", () => {
  for (const value of [undefined, ["2"], "", "0", "-1", "2.5", "1e3", "9".repeat(32)]) {
    assert.equal(parseAuditPageNumber(value), 1);
  }
});
