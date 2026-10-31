import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { canIssueInvoice } from "@/lib/invoice-workflow";
import { lockInvoiceNumber } from "@/lib/invoice-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const issueInvoiceSchema = z.object({ status: z.literal("issued") });

type AdminInvoiceRouteProps = {
  params: Promise<{ invoiceId: string }>;
};

export async function PATCH(request: Request, { params }: AdminInvoiceRouteProps) {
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
  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-invoice-issue");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid invoice status." },
      { status: body.status },
    );
  }
  const parsed = issueInvoiceSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an available invoice status." }, { status: 400 });
  }
  const { invoiceId } = await params;
  if (!invoiceId || invoiceId.length > 128) {
    return NextResponse.json({ message: "Invoice was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const initialInvoice = await transaction.invoice.findUnique({
      where: { id: invoiceId },
      select: { invoiceNumber: true },
    });
    if (!initialInvoice) {
      return { kind: "not_found" as const };
    }
    await lockInvoiceNumber(transaction, initialInvoice.invoiceNumber);
    const invoice = await transaction.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, invoiceNumber: true, status: true },
    });
    if (!invoice) {
      return { kind: "not_found" as const };
    }
    if (!canIssueInvoice(invoice.status)) {
      return { kind: "unavailable" as const };
    }
    const now = new Date();
    const updated = await transaction.invoice.updateMany({
      where: { id: invoice.id, status: "draft" },
      data: { status: parsed.data.status, issuedAt: now },
    });
    if (updated.count !== 1) {
      return { kind: "conflict" as const };
    }
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "invoice.issued",
        entityType: "invoice",
        entityId: invoice.id,
        details: { from: "draft", to: "issued", invoiceNumber: invoice.invoiceNumber },
      },
    });
    return { kind: "issued" as const };
  });

  if (outcome.kind === "not_found") {
    return NextResponse.json({ message: "Invoice was not found." }, { status: 404 });
  }
  if (outcome.kind === "unavailable") {
    return NextResponse.json({ message: "Only draft invoices can be issued." }, { status: 409 });
  }
  if (outcome.kind === "conflict") {
    return NextResponse.json({ message: "The invoice changed. Refresh and try again." }, { status: 409 });
  }
  return NextResponse.json({ message: "Invoice marked issued. No email was sent." });
}
