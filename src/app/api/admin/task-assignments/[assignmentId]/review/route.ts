import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import {
  getAdminTaskReviewStatus,
  getProjectMilestoneStatus,
  getProjectTaskStatus,
} from "@/lib/project-task-workflow";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const reviewSchema = z.object({ decision: z.enum(["approve", "request_changes"]) });

type TaskAssignmentReviewRouteProps = {
  params: Promise<{ assignmentId: string }>;
};

export async function PATCH(request: Request, { params }: TaskAssignmentReviewRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-task-review");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid task review." },
      { status: body.status },
    );
  }
  const parsed = reviewSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose approve or request changes." }, { status: 400 });
  }

  const { assignmentId } = await params;
  if (!assignmentId || assignmentId.length > 128) {
    return NextResponse.json({ message: "Task assignment was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const initialAssignment = await transaction.taskAssignment.findUnique({
      where: { id: assignmentId },
      select: { task: { select: { projectId: true } } },
    });
    if (!initialAssignment) {
      return { kind: "not_found" as const };
    }

    const projectId = initialAssignment.task.projectId;
    await lockProjectWorkflow(transaction, projectId);
    const assignment = await transaction.taskAssignment.findUnique({
      where: { id: assignmentId },
      select: {
        id: true,
        status: true,
        taskId: true,
        task: {
          select: {
            id: true,
            milestoneId: true,
            project: { select: { status: true } },
          },
        },
      },
    });
    if (!assignment || assignment.task.project.status !== "in_progress") {
      return { kind: "unavailable" as const };
    }

    const nextStatus = getAdminTaskReviewStatus(assignment.status, parsed.data.decision);
    if (!nextStatus) {
      return { kind: "invalid_transition" as const };
    }
    const updated = await transaction.taskAssignment.updateMany({
      where: { id: assignment.id, status: assignment.status },
      data: { status: nextStatus },
    });
    if (updated.count !== 1) {
      return { kind: "conflict" as const };
    }

    const assignments = await transaction.taskAssignment.findMany({
      where: { taskId: assignment.taskId },
      select: { status: true },
    });
    const taskStatus = getProjectTaskStatus(assignments.map(({ status }) => status));
    await transaction.projectTask.update({
      where: { id: assignment.taskId },
      data: {
        status: taskStatus,
        completedAt: taskStatus === "completed" ? new Date() : null,
      },
    });

    if (assignment.task.milestoneId) {
      const tasks = await transaction.projectTask.findMany({
        where: { milestoneId: assignment.task.milestoneId },
        select: { status: true },
      });
      const milestoneStatus = getProjectMilestoneStatus(tasks.map(({ status }) => status));
      await transaction.projectMilestone.update({
        where: { id: assignment.task.milestoneId },
        data: {
          status: milestoneStatus,
          completedAt: milestoneStatus === "completed" ? new Date() : null,
        },
      });
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: parsed.data.decision === "approve"
          ? "project.task_approved"
          : "project.task_changes_requested",
        entityType: "taskAssignment",
        entityId: assignment.id,
        details: { from: assignment.status, to: nextStatus },
      },
    });
    return { kind: "reviewed" as const };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ message: "Task assignment was not found." }, { status: 404 });
  }
  if (outcome.kind === "unavailable") {
    return NextResponse.json({ message: "Task review is available only while its project is active." }, { status: 409 });
  }
  if (outcome.kind === "invalid_transition" || outcome.kind === "conflict") {
    return NextResponse.json(
      { message: "This task assignment is no longer awaiting review. Refresh and try again." },
      { status: 409 },
    );
  }

  return NextResponse.json({ message: "Task review recorded." });
}
