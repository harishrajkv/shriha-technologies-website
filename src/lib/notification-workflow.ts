export const notificationEventTypes = [
  "quotation_ready",
  "project_update",
  "task_assigned",
  "deliverable_decision",
  "support_reply",
  "invoice_issued",
] as const;

export type NotificationEventType = (typeof notificationEventTypes)[number];
export type NotificationDeliveryStatus =
  | "queued"
  | "sending"
  | "retry_wait"
  | "sent"
  | "failed"
  | "delivery_unknown";

export type NotificationTemplate = {
  subject: string;
  text: string;
};

const templates: Record<NotificationEventType, NotificationTemplate> = {
  quotation_ready: {
    subject: "A quotation is ready to review",
    text: "A quotation is ready for you to review in the Shriha Technologies portal. Sign in using your usual portal address.",
  },
  project_update: {
    subject: "Your project has an update",
    text: "There is an update to a project in the Shriha Technologies portal. Sign in using your usual portal address.",
  },
  task_assigned: {
    subject: "A task is ready for you",
    text: "A task is available in your Shriha Technologies freelancer portal. Sign in using your usual portal address.",
  },
  deliverable_decision: {
    subject: "There is a deliverable review update",
    text: "A deliverable has a review update in the Shriha Technologies portal. Sign in using your usual portal address.",
  },
  support_reply: {
    subject: "There is a support ticket update",
    text: "There is an update to a support ticket in the Shriha Technologies portal. Sign in using your usual portal address.",
  },
  invoice_issued: {
    subject: "An invoice is ready to review",
    text: "An invoice is ready for you to review in the Shriha Technologies portal. Sign in using your usual portal address.",
  },
};

export function getNotificationTemplate(eventType: string): NotificationTemplate | null {
  if (!notificationEventTypes.some((knownType) => knownType === eventType)) {
    return null;
  }
  return { ...templates[eventType as NotificationEventType] };
}

export function parseRetryAfter(
  value: string | null,
  now = Date.now(),
): number | null {
  if (!value) {
    return null;
  }
  const normalized = value.trim();
  if (/^\d+(?:\.\d+)?$/u.test(normalized)) {
    const seconds = Number(normalized);
    return Math.min(seconds * 1_000, 24 * 60 * 60 * 1_000);
  }
  if (/^-/u.test(normalized)) {
    return null;
  }
  const timestamp = Date.parse(normalized);
  if (!Number.isFinite(timestamp)) {
    return null;
  }
  return Math.min(Math.max(0, timestamp - now), 24 * 60 * 60 * 1_000);
}

export function getNotificationRetryAt(
  attemptCount: number,
  now: number,
  retryAfterMs?: number | null,
) {
  const baseDelay = 30_000;
  const maxDelay = 6 * 60 * 60 * 1_000;
  const maxRetryAfter = 24 * 60 * 60 * 1_000;
  const exponentialDelay = Math.min(baseDelay * 2 ** Math.max(0, attemptCount - 1), maxDelay);
  const delay = retryAfterMs === undefined || retryAfterMs === null
    ? exponentialDelay
    : Math.min(Math.max(retryAfterMs, baseDelay), maxRetryAfter);
  return now + delay;
}

export type NotificationFailure = {
  phase: "token" | "send";
  kind: "http" | "network";
  statusCode?: number;
  retryAfterMs?: number | null;
};

export type NotificationFailureDecision = {
  status: "retry_wait" | "failed" | "delivery_unknown";
  nextAttemptAt: number | null;
  errorCode: string;
};

const MAX_NOTIFICATION_ATTEMPTS = 5;

export function decideNotificationFailure(
  failure: NotificationFailure,
  attemptCount: number,
  now = Date.now(),
): NotificationFailureDecision {
  const statusCode = failure.statusCode;
  const isExplicitThrottle = failure.kind === "http" && statusCode === 429;
  const tokenRequestFailed = failure.phase === "token";
  const safeToRetry = tokenRequestFailed && (
    failure.kind === "network" ||
    statusCode === 408 ||
    statusCode === 429 ||
    (statusCode !== undefined && statusCode >= 500)
  );

  if (safeToRetry || isExplicitThrottle) {
    if (attemptCount >= MAX_NOTIFICATION_ATTEMPTS) {
      return {
        status: "failed",
        nextAttemptAt: null,
        errorCode: "retry_limit_reached",
      };
    }
    return {
      status: "retry_wait",
      nextAttemptAt: getNotificationRetryAt(attemptCount, now, failure.retryAfterMs),
      errorCode: statusCode ? `http_${statusCode}` : `${failure.phase}_network_error`,
    };
  }

  if (failure.phase === "send" && (
    failure.kind === "network" ||
    statusCode === 408 ||
    (statusCode !== undefined && statusCode >= 500)
  )) {
    return {
      status: "delivery_unknown",
      nextAttemptAt: null,
      errorCode: statusCode ? `delivery_http_${statusCode}` : "delivery_network_error",
    };
  }

  return {
    status: "failed",
    nextAttemptAt: null,
    errorCode: statusCode ? `http_${statusCode}` : `${failure.phase}_request_failed`,
  };
}

export function canTransitionNotification(
  currentStatus: string,
  nextStatus: NotificationDeliveryStatus,
) {
  const transitions: Record<NotificationDeliveryStatus, readonly NotificationDeliveryStatus[]> = {
    queued: ["sending"],
    sending: ["sent", "retry_wait", "failed", "delivery_unknown"],
    retry_wait: ["sending", "failed"],
    sent: [],
    failed: [],
    delivery_unknown: ["sent", "failed"],
  };
  if (!Object.hasOwn(transitions, currentStatus)) {
    return false;
  }
  return transitions[currentStatus as NotificationDeliveryStatus].includes(nextStatus);
}

export type NotificationLogEntry = {
  eventId: string;
  eventType: NotificationEventType | "unknown";
  status: NotificationDeliveryStatus;
  attemptCount: number;
  errorCode?: string;
};

export function logNotificationState(
  logger: {
    info(fields: NotificationLogEntry, message: string): void;
    warn(fields: NotificationLogEntry, message: string): void;
  },
  entry: Omit<NotificationLogEntry, "eventType"> & { eventType: string },
) {
  const safeEntry: NotificationLogEntry = {
    eventId: entry.eventId,
    eventType: notificationEventTypes.find((knownType) => knownType === entry.eventType) ?? "unknown",
    status: entry.status,
    attemptCount: entry.attemptCount,
    ...(entry.errorCode ? { errorCode: entry.errorCode } : {}),
  };
  if (entry.status === "failed" || entry.status === "delivery_unknown") {
    logger.warn(safeEntry, "Notification delivery requires attention.");
    return;
  }
  logger.info(safeEntry, "Notification delivery state changed.");
}
