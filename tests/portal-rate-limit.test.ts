import assert from "node:assert/strict";
import test from "node:test";
import {
  AUTH_RATE_LIMIT_WINDOW_MS,
  decideRateLimitRequest,
  portalRateLimitPolicies,
} from "../src/lib/portal-rate-limit-policy";

test("portal rate-limit windows do not outlive shared Better Auth cleanup", () => {
  assert.ok(
    Object.values(portalRateLimitPolicies).every(
      ({ windowMs }) => windowMs <= AUTH_RATE_LIMIT_WINDOW_MS,
    ),
  );
  assert.equal(portalRateLimitPolicies["client-quote-request"].limit, 5);
  assert.equal(
    portalRateLimitPolicies["client-quote-request"].windowMs,
    AUTH_RATE_LIMIT_WINDOW_MS,
  );
  assert.equal(portalRateLimitPolicies["freelancer-project-invitation-response"].limit, 10);
});

test("rate limit allows requests through the configured maximum", () => {
  const first = decideRateLimitRequest(null, BigInt(10_000), 2, 60_000);
  const second = decideRateLimitRequest(
    { count: first.count, lastRequest: first.lastRequest },
    BigInt(20_000),
    2,
    60_000,
  );

  assert.equal(first.allowed, true);
  assert.equal(second.allowed, true);
  assert.equal(second.count, 2);
  assert.equal(second.retryAfterSeconds, null);
});

test("rate limit rejects excess requests without extending the active window", () => {
  const decision = decideRateLimitRequest(
    { count: 2, lastRequest: BigInt(10_000) },
    BigInt(20_000),
    2,
    60_000,
  );

  assert.equal(decision.allowed, false);
  assert.equal(decision.count, 2);
  assert.equal(decision.lastRequest, BigInt(10_000));
  assert.equal(decision.retryAfterSeconds, 50);
});

test("rate limit resets after its rolling window expires", () => {
  const decision = decideRateLimitRequest(
    { count: 2, lastRequest: BigInt(10_000) },
    BigInt(70_000),
    2,
    60_000,
  );

  assert.equal(decision.allowed, true);
  assert.equal(decision.count, 1);
  assert.equal(decision.lastRequest, BigInt(70_000));
  assert.equal(decision.retryAfterSeconds, null);
});
