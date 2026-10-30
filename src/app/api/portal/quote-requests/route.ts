import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const quoteRequestSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  organizationId: z.string().min(1).max(128),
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
      { message: body.status === 413 ? "Request body is too large." : "Invalid quotation request." },
      { status: body.status },
    );
  }

  const parsed = quoteRequestSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the quotation request details." }, { status: 400 });
  }

  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ message: "Sign in to request a quotation." }, { status: 401 });
  }

  if (session.user.role !== "client") {
    return NextResponse.json({ message: "Only client accounts can request quotations." }, { status: 403 });
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "client-quote-request");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const created = await prisma.$transaction(async (transaction) => {
    const membership = await transaction.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId: parsed.data.organizationId,
          userId: session.user.id,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      return false;
    }

    const request = await transaction.quoteRequest.create({
      data: {
        clientId: session.user.id,
        organizationId: parsed.data.organizationId,
        title: parsed.data.title,
        description: parsed.data.description,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "quote.requested",
        entityType: "quoteRequest",
        entityId: request.id,
        details: { organizationId: parsed.data.organizationId },
      },
    });

    return true;
  });

  if (!created) {
    return NextResponse.json({ message: "You are not a member of that organization." }, { status: 403 });
  }

  return NextResponse.json({ message: "Quotation request saved." }, { status: 201 });
}
