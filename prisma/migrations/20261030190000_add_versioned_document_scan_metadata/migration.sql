BEGIN;

ALTER TABLE "ProjectDocument"
    ADD COLUMN "versionGroupId" TEXT,
    ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
    ADD COLUMN "scanProvider" TEXT,
    ADD COLUMN "scanCompletedAt" TIMESTAMP(3);

UPDATE "ProjectDocument"
SET "versionGroupId" = "id"
WHERE "versionGroupId" IS NULL;

ALTER TABLE "ProjectDocument"
    ALTER COLUMN "versionGroupId" SET NOT NULL;

CREATE UNIQUE INDEX "ProjectDocument_versionGroupId_version_key"
    ON "ProjectDocument"("versionGroupId", "version");
CREATE INDEX "ProjectDocument_projectId_versionGroupId_createdAt_idx"
    ON "ProjectDocument"("projectId", "versionGroupId", "createdAt");

COMMIT;
