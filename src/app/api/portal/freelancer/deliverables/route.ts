import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { maySubmitDeliverable } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const deliverableSchema = z.object({
  projectId: z.string().min(1).max(128),
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().min(10).max(5000),
});

export async function POST(request: Request) {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return NextResponse.json({ message: setupIssue }, { status: 503 });
  }

  if (!isTrustedRequestOrigin(request.headers.get("origin"), process.env.BETTER_AUTH_URL)) {
    return NextResponse.json({ message: "Request origin was not accepted." }, { status: 403 });
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid deliverable submission." },
      { status: body.status },
    );
  }

  const parsed = deliverableSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the deliverable details." }, { status: 400 });
  }

  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ message: "Sign in to submit work." }, { status: 401 });
  }

  const user = session.user as typeof session.user & { approvalStatus: string };
  if (!maySubmitDeliverable(user.role, user.approvalStatus, user.emailVerified, "assigned")) {
    return NextResponse.json({ message: "Approved freelancer access is required." }, { status: 403 });
  }

  const retryAfter = await checkPortalRateLimit(user.id, "freelancer-deliverable-submit");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const deliverableId = await prisma.$transaction(async (transaction) => {
    await lockProjectWorkflow(transaction, parsed.data.projectId);

    const assignment = await transaction.projectAssignment.findFirst({
      where: {
        projectId: parsed.data.projectId,
        freelancerId: user.id,
        status: "assigned",
        project: {
          status: "in_progress",
          assignments: { some: { freelancerId: user.id, status: "assigned" } },
        },
      },
      select: { id: true },
    });

    if (!assignment) {
      return null;
    }

    const previousSubmissions = await transaction.deliverable.findMany({
      where: {
        projectId: parsed.data.projectId,
        submittedById: user.id,
        name: parsed.data.name,
        status: "changes_requested",
      },
      select: { id: true },
    });

    if (previousSubmissions.length > 0) {
      await transaction.deliverable.updateMany({
        where: { id: { in: previousSubmissions.map(({ id }) => id) } },
        data: { status: "superseded" },
      });
    }

    const deliverable = await transaction.deliverable.create({
      data: {
        projectId: parsed.data.projectId,
        submittedById: user.id,
        name: parsed.data.name,
        description: parsed.data.description,
      },
      select: { id: true },
    });

    await transaction.auditLog.create({
      data: {
        actorId: user.id,
        action: previousSubmissions.length > 0
          ? "deliverable.resubmitted"
          : "deliverable.submitted",
        entityType: "deliverable",
        entityId: deliverable.id,
        details: previousSubmissions.length > 0
          ? { supersededDeliverableIds: previousSubmissions.map(({ id }) => id) }
          : undefined,
      },
    });
    for (const previous of previousSubmissions) {
      await transaction.auditLog.create({
        data: {
          actorId: user.id,
          action: "deliverable.superseded",
          entityType: "deliverable",
          entityId: previous.id,
        },
      });
    }

    return deliverable.id;
  });

  if (!deliverableId) {
    return NextResponse.json(
      { message: "Work can only be submitted to a project assigned to your account." },
      { status: 403 },
    );
  }

  return NextResponse.json(
    { message: "Work summary submitted. An administrator can now move the project to client review." },
    { status: 201 },
  );
}
