BEGIN;

CREATE TABLE "Organization" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Organization_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrganizationMember" (
  "id" TEXT NOT NULL,
  "organizationId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'member',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrganizationMember_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "Project" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "QuoteRequest" ADD COLUMN "organizationId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN "organizationId" TEXT;

CREATE INDEX "Organization_name_idx" ON "Organization"("name");
CREATE UNIQUE INDEX "OrganizationMember_organizationId_userId_key"
  ON "OrganizationMember"("organizationId", "userId");
CREATE INDEX "OrganizationMember_userId_createdAt_idx"
  ON "OrganizationMember"("userId", "createdAt");

CREATE INDEX "Project_organizationId_status_idx"
  ON "Project"("organizationId", "status");
CREATE INDEX "QuoteRequest_organizationId_createdAt_idx"
  ON "QuoteRequest"("organizationId", "createdAt");
CREATE INDEX "Invoice_organizationId_status_idx"
  ON "Invoice"("organizationId", "status");

INSERT INTO "Organization" ("id", "name", "createdAt", "updatedAt")
SELECT
  'org_' || md5("User"."id"),
  COALESCE(
    NULLIF(BTRIM("User"."organizationName"), ''),
    NULLIF(BTRIM("User"."name"), ''),
    "User"."email"
  ),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "User"
WHERE "User"."role" = 'client'
   OR EXISTS (SELECT 1 FROM "Project" WHERE "Project"."clientId" = "User"."id")
   OR EXISTS (SELECT 1 FROM "QuoteRequest" WHERE "QuoteRequest"."clientId" = "User"."id")
   OR EXISTS (SELECT 1 FROM "Invoice" WHERE "Invoice"."clientId" = "User"."id");

INSERT INTO "OrganizationMember" ("id", "organizationId", "userId", "role", "createdAt")
SELECT
  'mem_' || md5("User"."id"),
  'org_' || md5("User"."id"),
  "User"."id",
  'owner',
  CURRENT_TIMESTAMP
FROM "User"
JOIN "Organization" ON "Organization"."id" = 'org_' || md5("User"."id");

UPDATE "Project"
SET "organizationId" = 'org_' || md5("clientId");
UPDATE "QuoteRequest"
SET "organizationId" = 'org_' || md5("clientId");
UPDATE "Invoice"
SET "organizationId" = 'org_' || md5("clientId");

ALTER TABLE "Project" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "QuoteRequest" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Invoice" ALTER COLUMN "organizationId" SET NOT NULL;

ALTER TABLE "OrganizationMember"
  ADD CONSTRAINT "OrganizationMember_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrganizationMember"
  ADD CONSTRAINT "OrganizationMember_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Project"
  ADD CONSTRAINT "Project_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "QuoteRequest"
  ADD CONSTRAINT "QuoteRequest_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Invoice"
  ADD CONSTRAINT "Invoice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
