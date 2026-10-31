import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { organizationMembershipFilter } from "@/lib/organization-policy";
import { getDeliverableDecisionStatus } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const decisionSchema = z.object({
  decision: z.enum(["approve", "request_changes"]),
});

type DeliverableRouteProps = {
  params: Promise<{ deliverableId: string }>;
};

export async function PATCH(request: Request, { params }: DeliverableRouteProps) {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return NextResponse.json({ message: setupIssue }, { status: 503 });
  }

  if (!isTrustedRequestOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ message: "Request origin was not accepted." }, { status: 403 });
  }

  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ message: "Sign in to review work." }, { status: 401 });
  }
  if (session.user.role !== "client") {
    return NextResponse.json({ message: "Client access is required." }, { status: 403 });
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "client-deliverable-review");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid review decision." },
      { status: body.status },
    );
  }

  const parsed = decisionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an available review decision." }, { status: 400 });
  }

  const { deliverableId } = await params;
  const outcome = await prisma.$transaction(async (transaction) => {
    const target = await transaction.deliverable.findFirst({
      where: {
        id: deliverableId,
        project: {
          organization: organizationMembershipFilter(session.user.id),
        },
      },
      select: { projectId: true },
    });
    if (!target) {
      return "unavailable";
    }

    await lockProjectWorkflow(transaction, target.projectId);

    const deliverable = await transaction.deliverable.findFirst({
      where: {
        id: deliverableId,
        status: "submitted",
        project: {
          status: "review",
          organization: organizationMembershipFilter(session.user.id),
        },
      },
      select: { id: true, status: true },
    });

    if (!deliverable) {
      return "unavailable";
    }

    const nextStatus = getDeliverableDecisionStatus(deliverable.status, parsed.data.decision);
    if (!nextStatus) {
      return "unavailable";
    }

    const updated = await transaction.deliverable.updateMany({
      where: { id: deliverable.id, status: "submitted" },
      data: {
        status: nextStatus,
        approvedAt: parsed.data.decision === "approve" ? new Date() : null,
        approvedById: parsed.data.decision === "approve" ? session.user.id : null,
      },
    });

    if (updated.count !== 1) {
      return "unavailable";
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: `deliverable.${parsed.data.decision === "approve" ? "approved" : "changes_requested"}`,
        entityType: "deliverable",
        entityId: deliverable.id,
      },
    });

    return "updated";
  });

  if (outcome !== "updated") {
    return NextResponse.json(
      { message: "This submission is unavailable or has already been reviewed." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    message: parsed.data.decision === "approve" ? "Deliverable approved." : "Changes requested.",
  });
}
