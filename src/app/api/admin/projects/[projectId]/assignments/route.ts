import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal, mayReceiveAssignment } from "@/lib/portal-policy";
import { canInviteProjectFreelancer } from "@/lib/project-assignment-workflow";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const assignmentSchema = z.object({
  freelancerId: z.string().min(1).max(128),
});

type ProjectAssignmentsRouteProps = {
  params: Promise<{ projectId: string }>;
};

export async function POST(request: Request, { params }: ProjectAssignmentsRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-project-assignment");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid project assignment." },
      { status: body.status },
    );
  }

  const parsed = assignmentSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an approved freelancer." }, { status: 400 });
  }

  const { projectId } = await params;
  const outcome = await prisma.$transaction(async (transaction) => {
    await lockProjectWorkflow(transaction, projectId);

    const [project, freelancer] = await Promise.all([
      transaction.project.findUnique({
        where: { id: projectId },
        select: { id: true, status: true },
      }),
      transaction.user.findUnique({
        where: { id: parsed.data.freelancerId },
        select: { id: true, role: true, approvalStatus: true, emailVerified: true },
      }),
    ]);

    if (!project || !freelancer ||
      !mayReceiveAssignment(
        freelancer.role,
        freelancer.approvalStatus,
        freelancer.emailVerified,
      )
    ) {
      return "unavailable";
    }

    if (project.status !== "planning") {
      return "project_not_plannable";
    }

    const existing = await transaction.projectAssignment.findUnique({
      where: {
        projectId_freelancerId: {
          projectId: project.id,
          freelancerId: freelancer.id,
        },
      },
      select: { id: true, status: true },
    });

    if (!canInviteProjectFreelancer(project.status, existing?.status ?? null)) {
      return "already_assigned";
    }

    const assignment = existing
      ? await transaction.projectAssignment.update({
        where: { id: existing.id },
        data: { status: "invited" },
        select: { id: true },
      })
      : await transaction.projectAssignment.create({
        data: {
          projectId: project.id,
          freelancerId: freelancer.id,
          status: "invited",
        },
        select: { id: true },
      });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: existing
          ? "project.freelancer_reinvited"
          : "project.freelancer_invited",
        entityType: "projectAssignment",
        entityId: assignment.id,
      },
    });

    return "created";
  });

  if (outcome === "already_assigned") {
    return NextResponse.json({ message: "This freelancer is already assigned to the project." }, { status: 409 });
  }
  if (outcome === "project_not_plannable") {
    return NextResponse.json(
      { message: "Freelancers can only be assigned while a project is in planning." },
      { status: 409 },
    );
  }
  if (outcome !== "created") {
    return NextResponse.json(
      { message: "The project or approved freelancer could not be found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ message: "Freelancer invitation sent in the portal." }, { status: 201 });
}
