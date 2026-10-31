import {
  parseRetryAfter,
  type NotificationFailure,
} from "../notification-workflow";
import type { NotificationTemplate } from "../notification-workflow";
import type { NotificationSender } from "../notification-outbox-worker";

type MicrosoftGraphNotificationOptions = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  mailbox: string;
  fetchImplementation?: typeof fetch;
};

type GraphTokenResponse = {
  access_token?: string;
};

function isSafeConfigurationValue(value: string) {
  return value.length > 0 && !/[\r\n]/u.test(value);
}

function graphFailure(
  phase: NotificationFailure["phase"],
  statusCode: number,
  retryAfterMs: number | null,
): NotificationFailure {
  return { phase, kind: "http", statusCode, retryAfterMs };
}

export function createMicrosoftGraphNotificationSender(
  options: MicrosoftGraphNotificationOptions,
): NotificationSender {
  const fetchImplementation = options.fetchImplementation ?? fetch;
  const configValues = [
    options.tenantId,
    options.clientId,
    options.clientSecret,
    options.mailbox,
  ];
  if (!configValues.every(isSafeConfigurationValue)) {
    throw new Error("Microsoft Graph notification configuration is incomplete.");
  }

  return {
    async send(recipientEmail, message: NotificationTemplate) {
      if (!isSafeConfigurationValue(recipientEmail)) {
        return { kind: "rejected", failure: { phase: "send", kind: "http", statusCode: 400 } };
      }

      let tokenResponse: Response;
      try {
        tokenResponse = await fetchImplementation(
          `https://login.microsoftonline.com/${encodeURIComponent(options.tenantId)}/oauth2/v2.0/token`,
          {
            method: "POST",
            headers: { "content-type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
              client_id: options.clientId,
              client_secret: options.clientSecret,
              scope: "https://graph.microsoft.com/.default",
              grant_type: "client_credentials",
            }),
            signal: AbortSignal.timeout(10_000),
            cache: "no-store",
            redirect: "error",
          },
        );
      } catch {
        return {
          kind: "rejected",
          failure: { phase: "token", kind: "network" },
        };
      }

      if (!tokenResponse.ok) {
        return {
          kind: "rejected",
          failure: graphFailure(
            "token",
            tokenResponse.status,
            parseRetryAfter(tokenResponse.headers.get("retry-after")),
          ),
        };
      }

      let token: GraphTokenResponse;
      try {
        token = await tokenResponse.json() as GraphTokenResponse;
      } catch {
        return {
          kind: "rejected",
          failure: { phase: "token", kind: "http", statusCode: 502 },
        };
      }

      if (!token.access_token || /[\r\n]/u.test(token.access_token)) {
        return {
          kind: "rejected",
          failure: { phase: "token", kind: "http", statusCode: 502 },
        };
      }

      let sendResponse: Response;
      try {
        sendResponse = await fetchImplementation(
          `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(options.mailbox)}/sendMail`,
          {
            method: "POST",
            headers: {
              authorization: `Bearer ${token.access_token}`,
              "content-type": "application/json",
            },
            body: JSON.stringify({
              message: {
                subject: message.subject,
                body: { contentType: "Text", content: message.text },
                toRecipients: [{ emailAddress: { address: recipientEmail } }],
              },
              saveToSentItems: true,
            }),
            signal: AbortSignal.timeout(10_000),
            cache: "no-store",
            redirect: "error",
          },
        );
      } catch {
        return {
          kind: "rejected",
          failure: { phase: "send", kind: "network" },
        };
      }

      if (sendResponse.status === 202) {
        return { kind: "accepted" };
      }

      return {
        kind: "rejected",
        failure: graphFailure(
          "send",
          sendResponse.status,
          parseRetryAfter(sendResponse.headers.get("retry-after")),
        ),
      };
    },
  };
}
