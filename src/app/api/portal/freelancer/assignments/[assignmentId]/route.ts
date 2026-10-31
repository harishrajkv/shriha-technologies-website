import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessPortal } from "@/lib/portal-policy";
import { getProjectAssignmentResponseStatus } from "@/lib/project-assignment-workflow";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const responseSchema = z.object({
  action: z.enum(["accept", "decline"]),
});

type FreelancerAssignmentRouteProps = {
  params: Promise<{ assignmentId: string }>;
};

export async function PATCH(request: Request, { params }: FreelancerAssignmentRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(
    session.user.id,
    "freelancer-project-invitation-response",
  );
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid invitation response." },
      { status: body.status },
    );
  }
  const parsed = responseSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose accept or decline." }, { status: 400 });
  }

  const { assignmentId } = await params;
  if (!assignmentId || assignmentId.length > 128) {
    return NextResponse.json({ message: "Invitation was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const initial = await transaction.projectAssignment.findFirst({
      where: { id: assignmentId, freelancerId: session.user.id },
      select: { projectId: true },
    });
    if (!initial) {
      return "unavailable";
    }

    await lockProjectWorkflow(transaction, initial.projectId);

    const assignment = await transaction.projectAssignment.findFirst({
      where: { id: assignmentId, freelancerId: session.user.id },
      select: {
        id: true,
        status: true,
        project: { select: { status: true } },
      },
    });
    if (!assignment) {
      return "unavailable";
    }

    const nextStatus = getProjectAssignmentResponseStatus(
      assignment.status,
      assignment.project.status,
      parsed.data.action,
    );
    if (!nextStatus) {
      return parsed.data.action === "accept" &&
        assignment.status === "invited" &&
        assignment.project.status !== "planning"
        ? "project_started"
        : "unavailable";
    }

    const updated = await transaction.projectAssignment.updateMany({
      where: { id: assignment.id, freelancerId: session.user.id, status: "invited" },
      data: { status: nextStatus },
    });
    if (updated.count !== 1) {
      return "unavailable";
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: parsed.data.action === "accept"
          ? "project.invitation_accepted"
          : "project.invitation_declined",
        entityType: "projectAssignment",
        entityId: assignment.id,
        details: { from: "invited", to: nextStatus },
      },
    });
    return "updated";
  });

  if (outcome === "project_started") {
    return NextResponse.json(
      { message: "This invitation expired when the project started." },
      { status: 409 },
    );
  }
  if (outcome !== "updated") {
    return NextResponse.json(
      { message: "This invitation is unavailable or has already been answered." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    message: parsed.data.action === "accept"
      ? "Project invitation accepted."
      : "Project invitation declined.",
    status: parsed.data.action === "accept" ? "assigned" : "declined",
  });
}
