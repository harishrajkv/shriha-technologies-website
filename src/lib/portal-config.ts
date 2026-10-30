export function getPortalSetupIssue() {
  if (!process.env.DATABASE_URL) {
    return "Portal database is not configured. Set DATABASE_URL to an approved PostgreSQL database.";
  }
  if (!process.env.BETTER_AUTH_SECRET || process.env.BETTER_AUTH_SECRET.length < 32) {
    return "Portal authentication is not configured. Set BETTER_AUTH_SECRET to a random value of at least 32 characters.";
  }
  if (!process.env.BETTER_AUTH_URL) {
    return "Portal authentication is not configured. Set BETTER_AUTH_URL.";
  }
  return null;
}

export function getEmailDeliverySetupIssue() {
  const required = [
    "MICROSOFT_TENANT_ID",
    "MICROSOFT_CLIENT_ID",
    "MICROSOFT_CLIENT_SECRET",
    "MICROSOFT_MAILBOX",
  ];
  const missing = required.filter((name) => !process.env[name]);

  if (missing.length > 0) {
    return `Email verification and password recovery require Microsoft Graph configuration: ${missing.join(", ")}.`;
  }
  return null;
}
