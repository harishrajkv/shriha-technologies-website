import {
  decideNotificationFailure,
  getNotificationTemplate,
  logNotificationState,
  type NotificationFailure,
  type NotificationLogEntry,
  type NotificationTemplate,
} from "./notification-workflow";

export type ClaimedNotification = {
  id: string;
  eventType: string;
  recipientEmail: string;
  attemptCount: number;
};

export interface NotificationOutboxStore {
  claimNextDue(now: number): Promise<ClaimedNotification | null>;
  markSent(id: string, sentAt: number): Promise<void>;
  scheduleRetry(id: string, nextAttemptAt: number, errorCode: string): Promise<void>;
  markFailed(id: string, errorCode: string): Promise<void>;
  markDeliveryUnknown(id: string, errorCode: string): Promise<void>;
}

export interface NotificationSender {
  send(recipientEmail: string, message: NotificationTemplate): Promise<
    | { kind: "accepted" }
    | { kind: "rejected"; failure: NotificationFailure }
  >;
}

export interface NotificationLogger {
  info(fields: NotificationLogEntry, message: string): void;
  warn(fields: NotificationLogEntry, message: string): void;
}

export async function deliverNextNotification(
  store: NotificationOutboxStore,
  sender: NotificationSender,
  logger: NotificationLogger,
  now = Date.now(),
) {
  const notification = await store.claimNextDue(now);
  if (!notification) {
    return "empty" as const;
  }

  const message = getNotificationTemplate(notification.eventType);
  if (!message) {
    await store.markFailed(notification.id, "unknown_event_type");
    logNotificationState(logger, {
      eventId: notification.id,
      eventType: notification.eventType,
      status: "failed",
      attemptCount: notification.attemptCount,
      errorCode: "unknown_event_type",
    });
    return "failed" as const;
  }

  let result: Awaited<ReturnType<NotificationSender["send"]>>;
  try {
    result = await sender.send(notification.recipientEmail, message);
  } catch {
    result = {
      kind: "rejected",
      failure: { phase: "send", kind: "network" },
    };
  }

  if (result.kind === "accepted") {
    await store.markSent(notification.id, now);
    logNotificationState(logger, {
      eventId: notification.id,
      eventType: notification.eventType,
      status: "sent",
      attemptCount: notification.attemptCount,
    });
    return "sent" as const;
  }

  const decision = decideNotificationFailure(result.failure, notification.attemptCount, now);
  if (decision.status === "retry_wait" && decision.nextAttemptAt !== null) {
    await store.scheduleRetry(notification.id, decision.nextAttemptAt, decision.errorCode);
  } else if (decision.status === "delivery_unknown") {
    await store.markDeliveryUnknown(notification.id, decision.errorCode);
  } else {
    await store.markFailed(notification.id, decision.errorCode);
  }

  logNotificationState(logger, {
    eventId: notification.id,
    eventType: notification.eventType,
    status: decision.status,
    attemptCount: notification.attemptCount,
    errorCode: decision.errorCode,
  });
  return decision.status;
}
