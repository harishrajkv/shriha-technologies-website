import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";
import { supportTicketCategories } from "@/lib/support-ticket-workflow";

const supportTicketSchema = z.object({
  organizationId: z.string().min(1).max(128),
  title: z.string().trim().min(3).max(160),
  category: z.enum(supportTicketCategories),
  message: z.string().trim().min(10).max(5000),
});

export async function POST(request: Request) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "client-support-ticket");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid support ticket." },
      { status: body.status },
    );
  }
  const parsed = supportTicketSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the ticket title and message." }, { status: 400 });
  }

  const result = await prisma.$transaction(async (transaction) => {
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
      return null;
    }

    const ticket = await transaction.supportTicket.create({
      data: {
        organizationId: parsed.data.organizationId,
        createdById: session.user.id,
        title: parsed.data.title,
        category: parsed.data.category,
      },
      select: { id: true },
    });
    const message = await transaction.supportTicketMessage.create({
      data: {
        ticketId: ticket.id,
        authorId: session.user.id,
        body: parsed.data.message,
      },
      select: { id: true },
    });
    await transaction.auditLog.createMany({
      data: [
        {
          actorId: session.user.id,
          action: "support_ticket.created",
          entityType: "supportTicket",
          entityId: ticket.id,
          details: { organizationId: parsed.data.organizationId, category: parsed.data.category },
        },
        {
          actorId: session.user.id,
          action: "support_ticket.message_created",
          entityType: "supportTicketMessage",
          entityId: message.id,
          details: { ticketId: ticket.id },
        },
      ],
    });
    return ticket.id;
  });

  if (!result) {
    return NextResponse.json({ message: "You are not a member of that organization." }, { status: 403 });
  }
  return NextResponse.json({ message: "Support ticket created.", id: result }, { status: 201 });
}
