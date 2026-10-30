import assert from "node:assert/strict";
import test from "node:test";
import {
  mayJoinOrganization,
  mayRemoveOrganizationMember,
  organizationMembershipFilter,
} from "../src/lib/organization-policy";

test("organization membership filters scope reads to an authenticated member", () => {
  assert.deepEqual(organizationMembershipFilter("user-1"), {
    memberships: { some: { userId: "user-1" } },
  });
});

test("only verified client accounts can receive organization membership", () => {
  assert.equal(mayJoinOrganization("client", true), true);
  assert.equal(mayJoinOrganization("client", false), false);
  assert.equal(mayJoinOrganization("freelancer", true), false);
  assert.equal(mayJoinOrganization("admin", true), false);
});

test("an organization cannot lose its final owner", () => {
  assert.equal(mayRemoveOrganizationMember("owner", 1), false);
  assert.equal(mayRemoveOrganizationMember("owner", 2), true);
  assert.equal(mayRemoveOrganizationMember("member", 0), true);
});
