import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal, mayReceiveAssignment } from "@/lib/portal-policy";
import { hasAcceptedProjectAssignments } from "@/lib/project-assignment-workflow";
import { getProjectMilestoneStatus } from "@/lib/project-task-workflow";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const dateSchema = z.string().datetime().optional();
const milestoneSchema = z.object({
  type: z.literal("milestone"),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(5000).optional(),
  dueAt: dateSchema,
  position: z.number().int().min(0).max(10000).optional(),
});
const taskSchema = z.object({
  type: z.literal("task"),
  milestoneId: z.string().min(1).max(128).optional(),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(5000).optional(),
  dueAt: dateSchema,
  freelancerIds: z.array(z.string().min(1).max(128)).min(1).max(20)
    .refine((ids) => new Set(ids).size === ids.length, "Freelancers must be unique."),
});
const workItemSchema = z.discriminatedUnion("type", [milestoneSchema, taskSchema]);

type ProjectWorkItemsRouteProps = {
  params: Promise<{ projectId: string }>;
};

export async function POST(request: Request, { params }: ProjectWorkItemsRouteProps) {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return NextResponse.json({ message: setupIssue }, { status: 503 });
  }
  if (!isTrustedRequestOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ message: "Request origin was not accepted." }, { status: 403 });
  }

  const session = await getAuthenticatedPortalSession();
  if (!session) {
    return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
  }
  if (session.user.role !== "admin") {
    return NextResponse.json({ message: "Administrator access is required." }, { status: 403 });
  }
  if (!mayAccessAdminPortal(session.user.role, session.user.twoFactorEnabled)) {
    return NextResponse.json(
      { message: "Administrator two-factor authentication is required." },
      { status: 403 },
    );
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-project-work-item");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid project work item." },
      { status: body.status },
    );
  }
  const parsed = workItemSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the milestone, task, and assignment details." }, { status: 400 });
  }

  const { projectId } = await params;
  if (!projectId || projectId.length > 128) {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    await lockProjectWorkflow(transaction, projectId);

    const project = await transaction.project.findUnique({
      where: { id: projectId },
      select: { id: true, status: true },
    });
    if (!project) {
      return { kind: "project_missing" as const };
    }
    if (project.status !== "planning" && project.status !== "in_progress") {
      return { kind: "project_closed" as const };
    }

    if (parsed.data.type === "milestone") {
      const milestone = await transaction.projectMilestone.create({
        data: {
          projectId,
          name: parsed.data.name,
          description: parsed.data.description || null,
          dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
          position: parsed.data.position ?? 0,
        },
        select: { id: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "project.milestone_created",
          entityType: "projectMilestone",
          entityId: milestone.id,
        },
      });
      return { kind: "milestone_created" as const, id: milestone.id };
    }

    if (parsed.data.milestoneId) {
      const milestone = await transaction.projectMilestone.findFirst({
        where: { id: parsed.data.milestoneId, projectId },
        select: { id: true },
      });
      if (!milestone) {
        return { kind: "milestone_missing" as const };
      }
    }

    const freelancers = parsed.data.freelancerIds.length === 0
      ? []
      : await transaction.user.findMany({
        where: { id: { in: parsed.data.freelancerIds } },
        select: { id: true, role: true, approvalStatus: true, emailVerified: true },
      });
    if (
      freelancers.length !== parsed.data.freelancerIds.length ||
      freelancers.some((freelancer) =>
        !mayReceiveAssignment(
          freelancer.role,
          freelancer.approvalStatus,
          freelancer.emailVerified,
        ),
      )
    ) {
      return { kind: "freelancer_unavailable" as const };
    }

    const projectAssignments = await transaction.projectAssignment.findMany({
      where: {
        projectId,
        freelancerId: { in: parsed.data.freelancerIds },
        status: "assigned",
      },
      select: { freelancerId: true },
    });
    if (!hasAcceptedProjectAssignments(
      parsed.data.freelancerIds,
      projectAssignments.map(({ freelancerId }) => freelancerId),
    )) {
      return { kind: "project_assignment_required" as const };
    }

    const task = await transaction.projectTask.create({
      data: {
        projectId,
        milestoneId: parsed.data.milestoneId ?? null,
        createdById: session.user.id,
        title: parsed.data.title,
        description: parsed.data.description || null,
        dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        assignments: parsed.data.freelancerIds.length > 0
          ? {
            create: parsed.data.freelancerIds.map((freelancerId) => ({
              freelancerId,
              assignedById: session.user.id,
            })),
          }
          : undefined,
      },
      select: { id: true },
    });
    if (parsed.data.milestoneId) {
      const milestoneTasks = await transaction.projectTask.findMany({
        where: { milestoneId: parsed.data.milestoneId },
        select: { status: true },
      });
      const milestoneStatus = getProjectMilestoneStatus(
        milestoneTasks.map(({ status }) => status),
      );
      await transaction.projectMilestone.update({
        where: { id: parsed.data.milestoneId },
        data: {
          status: milestoneStatus,
          completedAt: milestoneStatus === "completed" ? new Date() : null,
        },
      });
    }
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "project.task_created",
        entityType: "projectTask",
        entityId: task.id,
        details: { freelancerIds: parsed.data.freelancerIds },
      },
    });
    return { kind: "task_created" as const, id: task.id };
  });

  if (outcome.kind === "project_missing") {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }
  if (outcome.kind === "project_closed") {
    return NextResponse.json(
      { message: "Milestones and tasks can only be changed during planning or active work." },
      { status: 409 },
    );
  }
  if (outcome.kind === "milestone_missing") {
    return NextResponse.json({ message: "Choose a milestone belonging to this project." }, { status: 400 });
  }
  if (outcome.kind === "freelancer_unavailable") {
    return NextResponse.json({ message: "Choose verified, approved freelancer accounts." }, { status: 400 });
  }
  if (outcome.kind === "project_assignment_required") {
    return NextResponse.json(
      { message: "Freelancers must accept a project invitation before receiving task assignments." },
      { status: 409 },
    );
  }

  return NextResponse.json(
    {
      message: outcome.kind === "milestone_created" ? "Milestone created." : "Task created.",
      id: outcome.id,
    },
    { status: 201 },
  );
}
