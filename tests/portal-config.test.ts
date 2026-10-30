import assert from "node:assert/strict";
import test from "node:test";
import { getEmailDeliverySetupIssue } from "../src/lib/portal-config";

test("email-delivery setup check reports missing Graph configuration", () => {
  const names = [
    "MICROSOFT_TENANT_ID",
    "MICROSOFT_CLIENT_ID",
    "MICROSOFT_CLIENT_SECRET",
    "MICROSOFT_MAILBOX",
  ] as const;
  const previous = names.map((name) => process.env[name]);

  try {
    for (const name of names) {
      delete process.env[name];
    }

    assert.match(getEmailDeliverySetupIssue() ?? "", /Microsoft Graph configuration/);
  } finally {
    names.forEach((name, index) => {
      const value = previous[index];
      if (value === undefined) {
        delete process.env[name];
      } else {
        process.env[name] = value;
      }
    });

    test("email-delivery setup check accepts complete Graph configuration", () => {
      const values = {
        MICROSOFT_TENANT_ID: "test-tenant",
        MICROSOFT_CLIENT_ID: "test-client",
        MICROSOFT_CLIENT_SECRET: "test-secret",
        MICROSOFT_MAILBOX: "support@shrihatechnologies.com",
      } as const;
      const names = Object.keys(values) as (keyof typeof values)[];
      const previous = names.map((name) => process.env[name]);

      try {
        for (const name of names) {
          process.env[name] = values[name];
        }

        assert.equal(getEmailDeliverySetupIssue(), null);
      } finally {
        names.forEach((name, index) => {
          const value = previous[index];
          if (value === undefined) {
            delete process.env[name];
          } else {
            process.env[name] = value;
          }
        });
      }
    });
  }
});
