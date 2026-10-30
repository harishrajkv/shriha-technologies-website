import assert from "node:assert/strict";
import test from "node:test";
import {
  trackAuthEmailDelivery,
  withAuthEmailDeliveryTracking,
} from "../src/lib/auth-email-delivery";

test("email delivery tracking reports successful delivery", async () => {
  const tracked = await withAuthEmailDeliveryTracking(async () => {
    await trackAuthEmailDelivery(Promise.resolve());
    return "response";
  });

  assert.equal(tracked.result, "response");
  assert.equal(tracked.deliveryFailed, false);
});

test("email delivery tracking reports failed delivery", async () => {
  const tracked = await withAuthEmailDeliveryTracking(async () => {
    try {
      await trackAuthEmailDelivery(Promise.reject(new Error("delivery unavailable")));
    } catch {
      // Better Auth catches mail callback errors; the tracker must still retain the failure.
    }
    return "response";
  });

  assert.equal(tracked.result, "response");
  assert.equal(tracked.deliveryFailed, true);
});
