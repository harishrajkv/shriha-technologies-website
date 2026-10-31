import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { getFreelancerTaskStatus, getProjectTaskStatus } from "@/lib/project-task-workflow";
import { mayAccessPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const taskActionSchema = z.object({ action: z.enum(["start", "submit"]) });

type FreelancerTaskRouteProps = {
  params: Promise<{ taskId: string }>;
};

export async function PATCH(request: Request, { params }: FreelancerTaskRouteProps) {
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
  if (!mayAccessPortal(
    session.user.role,
    session.user.approvalStatus,
    session.user.emailVerified,
    "freelancer",
  )) {
    return NextResponse.json({ message: "Approved freelancer access is required." }, { status: 403 });
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "freelancer-task-update");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid task update." },
      { status: body.status },
    );
  }
  const parsed = taskActionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose a valid task action." }, { status: 400 });
  }

  const { taskId } = await params;
  if (!taskId || taskId.length > 128) {
    return NextResponse.json({ message: "Task was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const initialTask = await transaction.projectTask.findUnique({
      where: { id: taskId },
      select: { projectId: true },
    });
    if (!initialTask) {
      return { kind: "not_found" as const };
    }

    await lockProjectWorkflow(transaction, initialTask.projectId);
    const assignment = await transaction.taskAssignment.findFirst({
      where: {
        taskId,
        freelancerId: session.user.id,
        status: { in: ["assigned", "in_progress", "changes_requested"] },
        task: {
          project: {
            status: "in_progress",
            assignments: { some: { freelancerId: session.user.id, status: "assigned" } },
          },
        },
      },
      select: { id: true, status: true },
    });
    if (!assignment) {
      return { kind: "assignment_unavailable" as const };
    }

    const nextStatus = getFreelancerTaskStatus(assignment.status, parsed.data.action);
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
      where: { taskId },
      select: { status: true },
    });
    const taskStatus = getProjectTaskStatus(assignments.map(({ status }) => status));
    await transaction.projectTask.update({
      where: { id: taskId },
      data: { status: taskStatus, completedAt: null },
    });
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: parsed.data.action === "submit" ? "project.task_submitted" : "project.task_started",
        entityType: "taskAssignment",
        entityId: assignment.id,
        details: { from: assignment.status, to: nextStatus },
      },
    });
    return { kind: "updated" as const, status: nextStatus };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ message: "Task was not found." }, { status: 404 });
  }
  if (outcome.kind === "assignment_unavailable") {
    return NextResponse.json({ message: "This task is not assigned to your account or the project is not active." }, { status: 403 });
  }
  if (outcome.kind === "invalid_transition" || outcome.kind === "conflict") {
    return NextResponse.json(
      { message: "The task changed or this action is no longer available. Refresh and try again." },
      { status: 409 },
    );
  }

  return NextResponse.json({ message: "Task progress updated.", status: outcome.status });
}
