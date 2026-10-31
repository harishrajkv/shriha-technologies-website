import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { getQuotationDecisionStatus } from "@/lib/quotation-workflow";
import { mayAccessPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockQuotationRequest } from "@/lib/quotation-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const quotationDecisionSchema = z.object({ decision: z.enum(["accept", "reject"]) });

type ClientQuotationRouteProps = {
  params: Promise<{ quotationId: string }>;
};

export async function PATCH(request: Request, { params }: ClientQuotationRouteProps) {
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
    "client",
  )) {
    return NextResponse.json({ message: "Client access is required." }, { status: 403 });
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "client-quotation-decision");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid quotation decision." },
      { status: body.status },
    );
  }
  const parsed = quotationDecisionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose accept or reject." }, { status: 400 });
  }

  const { quotationId } = await params;
  if (!quotationId || quotationId.length > 128) {
    return NextResponse.json({ message: "Quotation was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const initialQuotation = await transaction.quotation.findUnique({
      where: { id: quotationId },
      select: { quoteRequestId: true },
    });
    if (!initialQuotation) {
      return { kind: "not_found" as const };
    }

    await lockQuotationRequest(transaction, initialQuotation.quoteRequestId);
    const quotation = await transaction.quotation.findFirst({
      where: {
        id: quotationId,
        quoteRequest: {
          organization: {
            memberships: { some: { userId: session.user.id } },
          },
        },
      },
      select: {
        id: true,
        status: true,
        expiresAt: true,
        quoteRequestId: true,
        quoteRequest: {
          select: {
            status: true,
            clientId: true,
            organizationId: true,
            title: true,
            description: true,
          },
        },
      },
    });
    if (!quotation || quotation.quoteRequest.status !== "responded") {
      return { kind: "not_found" as const };
    }
    if (quotation.status !== "offered") {
      return { kind: "unavailable" as const };
    }

    const now = new Date();
    if (quotation.expiresAt <= now) {
      await transaction.quotation.updateMany({
        where: { id: quotation.id, status: "offered" },
        data: { status: "expired" },
      });
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "quotation.expired",
          entityType: "quotation",
          entityId: quotation.id,
        },
      });
      return { kind: "expired" as const };
    }

    const nextStatus = getQuotationDecisionStatus(quotation.status, parsed.data.decision);
    if (!nextStatus) {
      return { kind: "unavailable" as const };
    }
    const updated = await transaction.quotation.updateMany({
      where: { id: quotation.id, status: "offered" },
      data: parsed.data.decision === "accept"
        ? { status: nextStatus, acceptedAt: now, acceptedById: session.user.id }
        : { status: nextStatus, rejectedAt: now, rejectedById: session.user.id },
    });
    if (updated.count !== 1) {
      return { kind: "unavailable" as const };
    }

    let projectId: string | null = null;
    if (parsed.data.decision === "accept") {
      const closedRequest = await transaction.quoteRequest.updateMany({
        where: { id: quotation.quoteRequestId, status: "responded" },
        data: { status: "closed" },
      });
      if (closedRequest.count !== 1) {
        throw new Error("Quotation request changed while recording acceptance.");
      }

      const project = await transaction.project.create({
        data: {
          clientId: quotation.quoteRequest.clientId,
          organizationId: quotation.quoteRequest.organizationId,
          quotationId: quotation.id,
          title: quotation.quoteRequest.title,
          description: quotation.quoteRequest.description,
        },
        select: { id: true },
      });
      projectId = project.id;
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "project.created",
          entityType: "project",
          entityId: project.id,
          details: { source: "quotation.acceptance", quotationId: quotation.id },
        },
      });
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: parsed.data.decision === "accept" ? "quotation.accepted" : "quotation.rejected",
        entityType: "quotation",
        entityId: quotation.id,
        details: { from: "offered", to: nextStatus },
      },
    });
    return { kind: "decided" as const, status: nextStatus, projectId };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ message: "Quotation was not found." }, { status: 404 });
  }
  if (outcome.kind === "expired") {
    return NextResponse.json({ message: "This quotation has expired." }, { status: 409 });
  }
  if (outcome.kind === "unavailable") {
    return NextResponse.json(
      { message: "This quotation is no longer available for a decision." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    message: outcome.status === "accepted"
      ? "Quotation accepted. A project has been created."
      : "Quotation declined.",
    status: outcome.status,
    ...(outcome.projectId ? { projectId: outcome.projectId } : {}),
  });
}
