import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import {
  getProjectStatusTransitionBlocker,
  projectLifecycleStatuses,
} from "@/lib/project-workflow";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const projectStatusSchema = z.object({
  status: z.enum(projectLifecycleStatuses),
});

type ProjectStatusRouteProps = {
  params: Promise<{ projectId: string }>;
};

export async function PATCH(request: Request, { params }: ProjectStatusRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-project-status");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid project status." },
      { status: body.status },
    );
  }

  const parsed = projectStatusSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an available project status." }, { status: 400 });
  }

  const { projectId } = await params;
  if (!projectId || projectId.length > 128) {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }

  const result = await prisma.$transaction(async (transaction) => {
    await lockProjectWorkflow(transaction, projectId);

    const project = await transaction.project.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        status: true,
        assignments: { select: { status: true } },
        deliverables: {
          select: {
            id: true,
            name: true,
            submittedById: true,
            status: true,
            submittedAt: true,
          },
        },
        tasks: { select: { status: true } },
      },
    });

    if (!project) {
      return { kind: "not_found" as const };
    }

    const blocker = getProjectStatusTransitionBlocker(
      project.status,
      parsed.data.status,
      project.assignments,
      project.deliverables,
      project.tasks,
    );
    if (blocker) {
      return { kind: "blocked" as const, message: blocker };
    }

    const updated = await transaction.project.updateMany({
      where: { id: project.id, status: project.status },
      data: { status: parsed.data.status },
    });
    if (updated.count !== 1) {
      return { kind: "conflict" as const };
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "project.status_changed",
        entityType: "project",
        entityId: project.id,
        details: { from: project.status, to: parsed.data.status },
      },
    });

    return { kind: "updated" as const };
  });

  if (result.kind === "not_found") {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }
  if (result.kind === "blocked") {
    return NextResponse.json({ message: result.message }, { status: 409 });
  }
  if (result.kind === "conflict") {
    return NextResponse.json(
      { message: "The project changed before this update could be saved. Refresh and try again." },
      { status: 409 },
    );
  }

  return NextResponse.json({ message: "Project status updated." });
}
