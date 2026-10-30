import "server-only";

type GraphMessage = {
  to: string;
  subject: string;
  text: string;
};

type TokenResponse = {
  access_token?: string;
};

function getGraphConfiguration() {
  const tenantId = process.env.MICROSOFT_TENANT_ID;
  const clientId = process.env.MICROSOFT_CLIENT_ID;
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET;
  const mailbox = process.env.MICROSOFT_MAILBOX;

  if (!tenantId || !clientId || !clientSecret || !mailbox) {
    throw new Error(
      "Microsoft Graph email is not configured. Set MICROSOFT_TENANT_ID, MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, and MICROSOFT_MAILBOX.",
    );
  }

  return { tenantId, clientId, clientSecret, mailbox };
}

export function assertMicrosoftGraphConfigured() {
  getGraphConfiguration();
}

export async function sendMicrosoftGraphMail({
  to,
  subject,
  text,
}: GraphMessage) {
  const { tenantId, clientId, clientSecret, mailbox } =
    getGraphConfiguration();
  const tokenUrl = `https://login.microsoftonline.com/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;
  const tokenResponse = await fetch(tokenUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      scope: "https://graph.microsoft.com/.default",
      grant_type: "client_credentials",
    }),
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });

  if (!tokenResponse.ok) {
    throw new Error(
      `Microsoft identity token request failed with status ${tokenResponse.status}.`,
    );
  }

  const token = (await tokenResponse.json()) as TokenResponse;
  if (!token.access_token) {
    throw new Error("Microsoft identity response did not include an access token.");
  }

  const sendResponse = await fetch(
    `https://graph.microsoft.com/v1.0/users/${encodeURIComponent(mailbox)}/sendMail`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token.access_token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        message: {
          subject,
          body: { contentType: "Text", content: text },
          toRecipients: [{ emailAddress: { address: to } }],
        },
        saveToSentItems: true,
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    },
  );

  if (!sendResponse.ok) {
    throw new Error(
      `Microsoft Graph email delivery failed with status ${sendResponse.status}.`,
    );
  }
}
