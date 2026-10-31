import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { lockSupportTicket } from "@/lib/support-ticket-lock";
import {
  canTransitionSupportTicket,
  supportTicketStatuses,
} from "@/lib/support-ticket-workflow";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const statusSchema = z.object({ status: z.enum(supportTicketStatuses) });

type AdminSupportTicketRouteProps = {
  params: Promise<{ ticketId: string }>;
};

export async function PATCH(request: Request, { params }: AdminSupportTicketRouteProps) {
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
  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-support-ticket-status");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid ticket status." },
      { status: body.status },
    );
  }
  const parsed = statusSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an available ticket status." }, { status: 400 });
  }
  const { ticketId } = await params;
  if (!ticketId || ticketId.length > 128) {
    return NextResponse.json({ message: "Support ticket was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    await lockSupportTicket(transaction, ticketId);
    const ticket = await transaction.supportTicket.findUnique({
      where: { id: ticketId },
      select: { id: true, status: true },
    });
    if (!ticket) {
      return { kind: "not_found" as const };
    }
    if (!canTransitionSupportTicket(ticket.status, parsed.data.status)) {
      return { kind: "unavailable" as const };
    }
    const updated = await transaction.supportTicket.updateMany({
      where: { id: ticket.id, status: ticket.status },
      data: { status: parsed.data.status },
    });
    if (updated.count !== 1) {
      return { kind: "conflict" as const };
    }
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "support_ticket.status_changed",
        entityType: "supportTicket",
        entityId: ticket.id,
        details: { from: ticket.status, to: parsed.data.status },
      },
    });
    return { kind: "updated" as const };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ message: "Support ticket was not found." }, { status: 404 });
  }
  if (outcome.kind === "unavailable") {
    return NextResponse.json({ message: "This ticket cannot move to that status." }, { status: 409 });
  }
  if (outcome.kind === "conflict") {
    return NextResponse.json({ message: "The ticket changed. Refresh and try again." }, { status: 409 });
  }
  return NextResponse.json({ message: "Ticket status updated." });
}
