import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { canIssueQuotation, calculateQuotationAmounts } from "@/lib/quotation-workflow";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import {
  lockQuotationIdempotencyKey,
  lockQuotationRequest,
} from "@/lib/quotation-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const lineItemSchema = z.object({
  description: z.string().trim().min(2).max(240),
  quantity: z.number().int().min(1).max(10_000),
  unitPrice: z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
});
const quotationSchema = z.object({
  idempotencyKey: z.string().uuid(),
  expiresAt: z.string().datetime(),
  terms: z.string().trim().min(10).max(5000),
  lineItems: z.array(lineItemSchema).min(1).max(20),
});

type QuotationRouteProps = {
  params: Promise<{ quoteRequestId: string }>;
};

export async function POST(request: Request, { params }: QuotationRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-quotation-issue");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid quotation." },
      { status: body.status },
    );
  }
  const parsed = quotationSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the quotation terms, expiry, and line items." }, { status: 400 });
  }

  const amounts = calculateQuotationAmounts(parsed.data.lineItems);
  const expiresAt = new Date(parsed.data.expiresAt);
  if (!amounts || expiresAt <= new Date()) {
    return NextResponse.json(
      { message: "Enter valid prices and an expiry date in the future." },
      { status: 400 },
    );
  }

  const { quoteRequestId } = await params;
  if (!quoteRequestId || quoteRequestId.length > 128) {
    return NextResponse.json({ message: "Quotation request was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    await lockQuotationRequest(transaction, quoteRequestId);
    await lockQuotationIdempotencyKey(transaction, parsed.data.idempotencyKey);

    const previousAttempt = await transaction.quotation.findUnique({
      where: { idempotencyKey: parsed.data.idempotencyKey },
      select: { id: true, quoteRequestId: true, createdById: true, revision: true },
    });
    if (previousAttempt) {
      return previousAttempt.quoteRequestId === quoteRequestId &&
        previousAttempt.createdById === session.user.id
        ? { kind: "idempotent" as const, id: previousAttempt.id, revision: previousAttempt.revision }
        : { kind: "idempotency_conflict" as const };
    }

    const quoteRequest = await transaction.quoteRequest.findUnique({
      where: { id: quoteRequestId },
      select: { id: true, status: true },
    });
    if (!quoteRequest || !canIssueQuotation(quoteRequest.status)) {
      return { kind: "unavailable" as const };
    }

    const offers = await transaction.quotation.findMany({
      where: { quoteRequestId, status: "offered" },
      select: { id: true, expiresAt: true },
    });
    const now = new Date();
    for (const offer of offers) {
      const nextStatus = offer.expiresAt <= now ? "expired" : "superseded";
      await transaction.quotation.updateMany({
        where: { id: offer.id, status: "offered" },
        data: { status: nextStatus },
      });
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: nextStatus === "expired" ? "quotation.expired" : "quotation.superseded",
          entityType: "quotation",
          entityId: offer.id,
          details: { reason: "A newer quotation revision was issued." },
        },
      });
    }

    const latestRevision = await transaction.quotation.findFirst({
      where: { quoteRequestId },
      orderBy: { revision: "desc" },
      select: { revision: true },
    });
    const revision = (latestRevision?.revision ?? 0) + 1;
    const quotation = await transaction.quotation.create({
      data: {
        quoteRequestId,
        createdById: session.user.id,
        revision,
        idempotencyKey: parsed.data.idempotencyKey,
        currency: "GBP",
        totalAmount: amounts.total,
        terms: parsed.data.terms,
        expiresAt,
        lineItems: {
          create: parsed.data.lineItems.map((item, position) => ({
            position,
            description: item.description,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            lineTotal: amounts.lineTotals[position],
          })),
        },
      },
      select: { id: true },
    });

    if (quoteRequest.status !== "responded") {
      const updatedRequest = await transaction.quoteRequest.updateMany({
        where: { id: quoteRequest.id, status: quoteRequest.status },
        data: { status: "responded" },
      });
      if (updatedRequest.count !== 1) {
        throw new Error("Quotation request changed while issuing a revision.");
      }
    }
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "quotation.offered",
        entityType: "quotation",
        entityId: quotation.id,
        details: { revision, totalAmount: amounts.total, currency: "GBP", expiresAt: expiresAt.toISOString() },
      },
    });

    return { kind: "created" as const, id: quotation.id, revision };
  });

  if (outcome.kind === "unavailable") {
    return NextResponse.json(
      { message: "This quote request is closed or unavailable for a quotation." },
      { status: 409 },
    );
  }
  if (outcome.kind === "idempotency_conflict") {
    return NextResponse.json({ message: "This request key has already been used." }, { status: 409 });
  }

  return NextResponse.json(
    {
      message: outcome.kind === "created"
        ? "Quotation published to the client portal. No email was sent."
        : "This quotation was already published.",
      id: outcome.id,
      revision: outcome.revision,
    },
    { status: outcome.kind === "created" ? 201 : 200 },
  );
}
