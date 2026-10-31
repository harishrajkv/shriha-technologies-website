BEGIN;

CREATE TABLE "NotificationOutbox" (
    "id" TEXT NOT NULL,
    "eventKey" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "templateVersion" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'queued',
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "nextAttemptAt" TIMESTAMP(3),
    "lastAttemptAt" TIMESTAMP(3),
    "leaseExpiresAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "lastErrorCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationOutbox_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "NotificationOutbox_eventKey_key"
    ON "NotificationOutbox"("eventKey");
CREATE INDEX "NotificationOutbox_status_nextAttemptAt_createdAt_idx"
    ON "NotificationOutbox"("status", "nextAttemptAt", "createdAt");
CREATE INDEX "NotificationOutbox_recipientId_createdAt_idx"
    ON "NotificationOutbox"("recipientId", "createdAt");
CREATE INDEX "NotificationOutbox_entityType_entityId_createdAt_idx"
    ON "NotificationOutbox"("entityType", "entityId", "createdAt");

ALTER TABLE "NotificationOutbox"
    ADD CONSTRAINT "NotificationOutbox_recipientId_fkey"
    FOREIGN KEY ("recipientId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

COMMIT;
