import assert from "node:assert/strict";
import test from "node:test";
import { createMicrosoftGraphNotificationSender } from "../src/lib/integrations/microsoft-graph-notification-sender";
import { getNotificationTemplate } from "../src/lib/notification-workflow";

const options = {
  tenantId: "synthetic-tenant",
  clientId: "synthetic-client",
  clientSecret: "synthetic-secret",
  mailbox: "notifications@example.test",
};

test("Microsoft Graph notification sender uses mocked token and send endpoints", async () => {
  const requests: Array<{ url: string; init?: RequestInit }> = [];
  const sender = createMicrosoftGraphNotificationSender({
    ...options,
    fetchImplementation: async (input, init) => {
      const url = String(input);
      requests.push({ url, init });
      return url.includes("/oauth2/v2.0/token")
        ? Response.json({ access_token: "synthetic-access-token" })
        : new Response(null, { status: 202 });
    },
  });
  const message = getNotificationTemplate("support_reply");
  assert.ok(message);

  assert.deepEqual(await sender.send("recipient@example.test", message), { kind: "accepted" });
  assert.equal(requests.length, 2);
  assert.match(requests[0].url, /synthetic-tenant/u);
  assert.match(requests[1].url, /notifications%40example\.test\/sendMail/u);
  assert.equal(new Headers(requests[1].init?.headers).get("authorization"), "Bearer synthetic-access-token");
  assert.equal(JSON.parse(String(requests[1].init?.body)).message.body.content, message.text);
});

test("Microsoft Graph token failures are retryable only before mail send", async () => {
  let calls = 0;
  const sender = createMicrosoftGraphNotificationSender({
    ...options,
    fetchImplementation: async () => {
      calls += 1;
      return new Response(null, { status: 429, headers: { "retry-after": "120" } });
    },
  });
  const message = getNotificationTemplate("project_update");
  assert.ok(message);

  assert.deepEqual(await sender.send("recipient@example.test", message), {
    kind: "rejected",
    failure: { phase: "token", kind: "http", statusCode: 429, retryAfterMs: 120_000 },
  });
  assert.equal(calls, 1);
});

test("Microsoft Graph never hides ambiguous send failures as safe retries", async () => {
  const sender = createMicrosoftGraphNotificationSender({
    ...options,
    fetchImplementation: async (input) => {
      if (String(input).includes("/oauth2/v2.0/token")) {
        return Response.json({ access_token: "synthetic-access-token" });
      }
      return new Response(null, { status: 503 });
    },
  });
  const message = getNotificationTemplate("deliverable_decision");
  assert.ok(message);

  assert.deepEqual(await sender.send("recipient@example.test", message), {
    kind: "rejected",
    failure: { phase: "send", kind: "http", statusCode: 503, retryAfterMs: null },
  });
});

test("Microsoft Graph sender rejects missing configuration and does not expose response bodies", async () => {
  assert.throws(() =>
    createMicrosoftGraphNotificationSender({
      ...options,
      clientSecret: "",
      fetchImplementation: fetch,
    }),
  );

  const sender = createMicrosoftGraphNotificationSender({
    ...options,
    fetchImplementation: async (input) =>
      String(input).includes("/oauth2/v2.0/token")
        ? Response.json({ access_token: "synthetic-access-token" })
        : new Response("provider secret", { status: 403 }),
  });
  const message = getNotificationTemplate("invoice_issued");
  assert.ok(message);

  const result = await sender.send("recipient@example.test", message);
  assert.deepEqual(result, {
    kind: "rejected",
    failure: { phase: "send", kind: "http", statusCode: 403, retryAfterMs: null },
  });
  assert.doesNotMatch(JSON.stringify(result), /provider secret/u);
});
