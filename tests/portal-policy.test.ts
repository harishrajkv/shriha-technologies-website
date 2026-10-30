import assert from "node:assert/strict";
import test from "node:test";
import {
  canBootstrapAdmin,
  mayAccessAdminPortal,
  mayAccessPortal,
} from "../src/lib/portal-policy";
import { registrationSchema } from "../src/lib/portal-validation";

test("admin bootstrap respects the allowlist and hard two-account cap", () => {
  assert.equal(canBootstrapAdmin(0, 0), false);
  assert.equal(canBootstrapAdmin(0, 1), true);
  assert.equal(canBootstrapAdmin(1, 1), false);
  assert.equal(canBootstrapAdmin(1, 3), true);
  assert.equal(canBootstrapAdmin(2, 3), false);
});

test("clients can access the client workspace only", () => {
  assert.equal(mayAccessPortal("client", "approved", true, "client"), true);
  assert.equal(mayAccessPortal("client", "approved", true, "admin"), false);
  assert.equal(mayAccessPortal("client", "approved", true, "freelancer"), false);
  assert.equal(mayAccessPortal("client", "approved", false, "client"), false);
});

test("freelancer access requires both the freelancer role and approval", () => {
  assert.equal(mayAccessPortal("freelancer", "pending", true, "freelancer"), false);
  assert.equal(mayAccessPortal("freelancer", "rejected", true, "freelancer"), false);
  assert.equal(mayAccessPortal("freelancer", "approved", true, "freelancer"), true);
  assert.equal(mayAccessPortal("freelancer", "approved", false, "freelancer"), false);
  assert.equal(mayAccessPortal("freelancer", "approved", true, "admin"), false);
});

test("admin access cannot be granted by registration role checks", () => {
  assert.equal(mayAccessPortal("admin", "approved", true, "admin"), true);
  assert.equal(mayAccessPortal("admin", "approved", false, "admin"), false);
  assert.equal(mayAccessAdminPortal("admin", false), false);
  assert.equal(mayAccessAdminPortal("admin", undefined), false);
  assert.equal(mayAccessAdminPortal("admin", null), false);
  assert.equal(mayAccessAdminPortal("admin", true), true);
  assert.equal(mayAccessAdminPortal("client", true), false);
  assert.equal(mayAccessAdminPortal("freelancer", true), false);
  assert.equal(registrationSchema.safeParse({
    name: "Portal User",
    email: "user@example.com",
    password: "A-long-random-password-123",
    role: "admin",
  }).success, false);
});

test("registration enforces valid email and strong password length", () => {
  const base = {
    name: "Portal User",
    email: "user@example.com",
    role: "client",
  };
  assert.equal(registrationSchema.safeParse({ ...base, password: "short" }).success, false);
  assert.equal(registrationSchema.safeParse({
    ...base,
    email: "not-an-email",
    password: "A-long-random-password-123",
  }).success, false);
  assert.equal(registrationSchema.safeParse({
    ...base,
    password: "A-long-random-password-123",
  }).success, true);
});

test("server registration schema rejects missing names, long inputs, and unauthorized roles", () => {
  const valid = {
    name: "Portal User",
    email: "user@example.com",
    password: "A-long-random-password-123",
    role: "client",
  };

  assert.equal(registrationSchema.safeParse({ ...valid, name: " " }).success, false);
  assert.equal(registrationSchema.safeParse({ ...valid, name: "x".repeat(101) }).success, false);
  assert.equal(registrationSchema.safeParse({ ...valid, password: "x".repeat(129) }).success, false);
  assert.equal(registrationSchema.safeParse({ ...valid, role: "admin" }).success, false);
});
