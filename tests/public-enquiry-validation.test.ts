import assert from "node:assert/strict";
import test from "node:test";
import { publicQuoteEnquirySchema } from "../src/lib/public-enquiry-validation";

const validEnquiry = {
  name: "  Shriha Client  ",
  email: "  client@example.test ",
  organisation: "  Example Ltd  ",
  service: "IT consulting",
  details: "  We need help planning a cloud migration.  ",
};

test("public quote enquiry trims and validates field values", () => {
  assert.deepEqual(publicQuoteEnquirySchema.parse(validEnquiry), {
    name: "Shriha Client",
    email: "client@example.test",
    organisation: "Example Ltd",
    service: "IT consulting",
    details: "We need help planning a cloud migration.",
  });
});

test("public quote enquiry rejects whitespace, malformed email, and overlong values", () => {
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, name: "   " }).success, false);
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, email: "not-an-email" }).success, false);
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, organisation: "x".repeat(161) }).success, false);
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, service: "Unknown service" }).success, false);
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, details: "x".repeat(5001) }).success, false);
  assert.equal(publicQuoteEnquirySchema.safeParse({ ...validEnquiry, details: "          " }).success, false);
});
