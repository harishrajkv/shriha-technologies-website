import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { canTransitionQuoteRequest, mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const quoteRequestStatusSchema = z.object({
  status: z.enum(["in_review", "responded", "closed"]),
});

type QuoteRequestRouteProps = {
  params: Promise<{ quoteRequestId: string }>;
};

export async function PATCH(request: Request, { params }: QuoteRequestRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-quote-status");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid quotation request update." },
      { status: body.status },
    );
  }

  const parsed = quoteRequestStatusSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an available status." }, { status: 400 });
  }

  const { quoteRequestId } = await params;
  const outcome = await prisma.$transaction(async (transaction) => {
    const quoteRequest = await transaction.quoteRequest.findUnique({
      where: { id: quoteRequestId },
      select: { id: true, status: true },
    });

    if (!quoteRequest || !canTransitionQuoteRequest(quoteRequest.status, parsed.data.status)) {
      return "unavailable";
    }

    const updated = await transaction.quoteRequest.updateMany({
      where: { id: quoteRequest.id, status: quoteRequest.status },
      data: { status: parsed.data.status },
    });

    if (updated.count !== 1) {
      return "unavailable";
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "quote_request.status_changed",
        entityType: "quoteRequest",
        entityId: quoteRequest.id,
        details: { from: quoteRequest.status, to: parsed.data.status },
      },
    });

    return "updated";
  });

  if (outcome !== "updated") {
    return NextResponse.json(
      { message: "This request is unavailable or cannot move to that status." },
      { status: 409 },
    );
  }

  return NextResponse.json({ message: "Quotation request status updated." });
}
