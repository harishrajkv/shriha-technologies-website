import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal, mayReceiveAssignment } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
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
    const [project, freelancer] = await Promise.all([
      transaction.project.findUnique({
        where: { id: projectId },
        select: { id: true },
      }),
      transaction.user.findUnique({
        where: { id: parsed.data.freelancerId },
        select: { id: true, role: true, approvalStatus: true, emailVerified: true },
      }),
    ]);

    if (
      !project ||
      !freelancer ||
      !mayReceiveAssignment(
        freelancer.role,
        freelancer.approvalStatus,
        freelancer.emailVerified,
      )
    ) {
      return "unavailable";
    }

    const created = await transaction.projectAssignment.createMany({
      data: {
        projectId: project.id,
        freelancerId: freelancer.id,
        status: "assigned",
      },
      skipDuplicates: true,
    });

    if (created.count !== 1) {
      return "already_assigned";
    }

    const assignment = await transaction.projectAssignment.findUnique({
      where: {
        projectId_freelancerId: {
          projectId: project.id,
          freelancerId: freelancer.id,
        },
      },
      select: { id: true },
    });

    if (!assignment) {
      throw new Error("New project assignment could not be read after creation.");
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "project.freelancer_assigned",
        entityType: "projectAssignment",
        entityId: assignment.id,
      },
    });

    return "created";
  });

  if (outcome === "already_assigned") {
    return NextResponse.json({ message: "This freelancer is already assigned to the project." }, { status: 409 });
  }
  if (outcome !== "created") {
    return NextResponse.json(
      { message: "The project or approved freelancer could not be found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ message: "Freelancer assigned to the project." }, { status: 201 });
}
