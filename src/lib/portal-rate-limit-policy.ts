export const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60_000;

export const portalRateLimitPolicies = {
  "admin-project-assignment": { limit: 20, windowMs: 60_000 },
  "admin-project-status": { limit: 30, windowMs: 60_000 },
  "admin-project-work-item": { limit: 30, windowMs: 60_000 },
  "admin-task-review": { limit: 30, windowMs: 60_000 },
  "admin-quote-status": { limit: 30, windowMs: 60_000 },
  "admin-quotation-issue": { limit: 20, windowMs: 60_000 },
  "client-quotation-decision": { limit: 10, windowMs: 60_000 },
  "admin-freelancer-approval": { limit: 20, windowMs: 60_000 },
  "admin-organization-membership": { limit: 30, windowMs: 60_000 },
  "client-deliverable-review": { limit: 20, windowMs: 60_000 },
  "freelancer-deliverable-submit": { limit: 10, windowMs: 60_000 },
  "freelancer-task-update": { limit: 30, windowMs: 60_000 },
  "freelancer-project-invitation-response": { limit: 10, windowMs: 60_000 },
  "profile-update": { limit: 10, windowMs: 60_000 },
  "client-quote-request": { limit: 5, windowMs: AUTH_RATE_LIMIT_WINDOW_MS },
  "client-support-ticket": { limit: 5, windowMs: AUTH_RATE_LIMIT_WINDOW_MS },
  "client-support-ticket-message": { limit: 20, windowMs: 60_000 },
  "admin-support-ticket-status": { limit: 30, windowMs: 60_000 },
  "admin-support-ticket-message": { limit: 30, windowMs: 60_000 },
  "admin-invoice-create": { limit: 10, windowMs: 60_000 },
  "admin-invoice-issue": { limit: 20, windowMs: 60_000 },
} as const;

export type PortalRateLimitAction = keyof typeof portalRateLimitPolicies;

export type RateLimitSnapshot = {
  count: number;
  lastRequest: bigint;
};

export type RateLimitDecision = {
  allowed: boolean;
  count: number;
  lastRequest: bigint;
  retryAfterSeconds: number | null;
};

export function decideRateLimitRequest(
  previous: RateLimitSnapshot | null,
  now: bigint,
  limit: number,
  windowMs: number,
): RateLimitDecision {
  if (!previous || now - previous.lastRequest >= BigInt(windowMs)) {
    return {
      allowed: true,
      count: 1,
      lastRequest: now,
      retryAfterSeconds: null,
    };
  }

  if (previous.count >= limit) {
    return {
      allowed: false,
      count: previous.count,
      lastRequest: previous.lastRequest,
      retryAfterSeconds: Math.max(
        1,
        Math.ceil(Number(previous.lastRequest + BigInt(windowMs) - now) / 1000),
      ),
    };
  }

  return {
    allowed: true,
    count: previous.count + 1,
    lastRequest: now,
    retryAfterSeconds: null,
  };
}
