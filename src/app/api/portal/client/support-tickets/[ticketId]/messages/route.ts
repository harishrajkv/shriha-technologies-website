import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockSupportTicket } from "@/lib/support-ticket-lock";
import { getClientSupportReplyStatus } from "@/lib/support-ticket-workflow";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const messageSchema = z.object({ message: z.string().trim().min(10).max(5000) });

type ClientSupportMessageRouteProps = {
  params: Promise<{ ticketId: string }>;
};

export async function POST(request: Request, { params }: ClientSupportMessageRouteProps) {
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
  const retryAfter = await checkPortalRateLimit(session.user.id, "client-support-ticket-message");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid support message." },
      { status: body.status },
    );
  }
  const parsed = messageSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Enter a message between 10 and 5,000 characters." }, { status: 400 });
  }

  const { ticketId } = await params;
  if (!ticketId || ticketId.length > 128) {
    return NextResponse.json({ message: "Support ticket was not found." }, { status: 404 });
  }

  const result = await prisma.$transaction(async (transaction) => {
    await lockSupportTicket(transaction, ticketId);
    const ticket = await transaction.supportTicket.findFirst({
      where: {
        id: ticketId,
        organization: { memberships: { some: { userId: session.user.id } } },
      },
      select: { id: true, status: true },
    });
    if (!ticket) {
      return { kind: "not_found" as const };
    }
    const nextStatus = getClientSupportReplyStatus(ticket.status);
    if (!nextStatus) {
      return { kind: "closed" as const };
    }
    const updated = await transaction.supportTicket.updateMany({
      where: { id: ticket.id, status: ticket.status },
      data: { status: nextStatus, updatedAt: new Date() },
    });
    if (updated.count !== 1) {
      return { kind: "conflict" as const };
    }
    if (nextStatus !== ticket.status) {
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "support_ticket.status_changed",
          entityType: "supportTicket",
          entityId: ticket.id,
          details: { from: ticket.status, to: nextStatus, reason: "client_reply" },
        },
      });
    }

    const message = await transaction.supportTicketMessage.create({
      data: { ticketId: ticket.id, authorId: session.user.id, body: parsed.data.message },
      select: { id: true },
    });
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "support_ticket.message_created",
        entityType: "supportTicketMessage",
        entityId: message.id,
        details: { ticketId: ticket.id },
      },
    });
    return { kind: "created" as const };
  });

  if (result.kind === "not_found") {
    return NextResponse.json({ message: "Support ticket was not found." }, { status: 404 });
  }
  if (result.kind === "closed") {
    return NextResponse.json({ message: "This ticket is closed and cannot receive replies." }, { status: 409 });
  }
  if (result.kind === "conflict") {
    return NextResponse.json({ message: "The ticket changed. Refresh and try again." }, { status: 409 });
  }
  return NextResponse.json({ message: "Reply added." }, { status: 201 });
}
