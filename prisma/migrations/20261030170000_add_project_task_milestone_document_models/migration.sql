BEGIN;

CREATE TABLE "ProjectMilestone" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "position" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectMilestone_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProjectTask" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "milestoneId" TEXT,
    "createdById" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "dueAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectTask_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TaskAssignment" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "freelancerId" TEXT NOT NULL,
    "assignedById" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'assigned',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TaskAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProjectDocument" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "storageKey" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "byteSize" BIGINT NOT NULL,
    "sha256" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending_scan',
    "audience" TEXT NOT NULL DEFAULT 'project_members',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectDocument_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProjectMilestone_projectId_status_position_idx"
    ON "ProjectMilestone"("projectId", "status", "position");
CREATE INDEX "ProjectTask_projectId_status_dueAt_idx"
    ON "ProjectTask"("projectId", "status", "dueAt");
CREATE INDEX "ProjectTask_milestoneId_status_idx"
    ON "ProjectTask"("milestoneId", "status");
CREATE INDEX "ProjectTask_createdById_createdAt_idx"
    ON "ProjectTask"("createdById", "createdAt");
CREATE INDEX "TaskAssignment_freelancerId_status_idx"
    ON "TaskAssignment"("freelancerId", "status");
CREATE INDEX "TaskAssignment_taskId_status_idx"
    ON "TaskAssignment"("taskId", "status");
CREATE UNIQUE INDEX "TaskAssignment_taskId_freelancerId_key"
    ON "TaskAssignment"("taskId", "freelancerId");
CREATE UNIQUE INDEX "ProjectDocument_storageKey_key"
    ON "ProjectDocument"("storageKey");
CREATE INDEX "ProjectDocument_projectId_status_createdAt_idx"
    ON "ProjectDocument"("projectId", "status", "createdAt");
CREATE INDEX "ProjectDocument_uploadedById_createdAt_idx"
    ON "ProjectDocument"("uploadedById", "createdAt");

ALTER TABLE "ProjectMilestone"
    ADD CONSTRAINT "ProjectMilestone_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectTask"
    ADD CONSTRAINT "ProjectTask_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectTask"
    ADD CONSTRAINT "ProjectTask_milestoneId_fkey"
    FOREIGN KEY ("milestoneId") REFERENCES "ProjectMilestone"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProjectTask"
    ADD CONSTRAINT "ProjectTask_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TaskAssignment"
    ADD CONSTRAINT "TaskAssignment_taskId_fkey"
    FOREIGN KEY ("taskId") REFERENCES "ProjectTask"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskAssignment"
    ADD CONSTRAINT "TaskAssignment_freelancerId_fkey"
    FOREIGN KEY ("freelancerId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "TaskAssignment"
    ADD CONSTRAINT "TaskAssignment_assignedById_fkey"
    FOREIGN KEY ("assignedById") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument"
    ADD CONSTRAINT "ProjectDocument_projectId_fkey"
    FOREIGN KEY ("projectId") REFERENCES "Project"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProjectDocument"
    ADD CONSTRAINT "ProjectDocument_uploadedById_fkey"
    FOREIGN KEY ("uploadedById") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;

COMMIT;
