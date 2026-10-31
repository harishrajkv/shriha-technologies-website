import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { calculateInvoiceAmount } from "@/lib/invoice-workflow";
import { lockInvoiceNumber } from "@/lib/invoice-workflow-lock";
import { lockProjectWorkflow } from "@/lib/project-workflow-lock";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const invoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(3).max(64).regex(/^[A-Za-z0-9][A-Za-z0-9/_-]*$/),
  amount: z.string().regex(/^\d{1,10}(?:\.\d{1,2})?$/),
  dueDate: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
});

type ProjectInvoiceRouteProps = {
  params: Promise<{ projectId: string }>;
};

export async function POST(request: Request, { params }: ProjectInvoiceRouteProps) {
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
  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-invoice-create");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid invoice details." },
      { status: body.status },
    );
  }
  const parsed = invoiceSchema.safeParse(body.value);
  const amount = parsed.success ? calculateInvoiceAmount(parsed.data.amount) : null;
  const dueAt = parsed.success && parsed.data.dueDate
    ? new Date(`${parsed.data.dueDate}T23:59:59.999Z`)
    : null;
  if (
    !parsed.success ||
    !amount ||
    (dueAt && (
      Number.isNaN(dueAt.getTime()) ||
      dueAt.toISOString().slice(0, 10) !== parsed.data.dueDate ||
      dueAt <= new Date()
    ))
  ) {
    return NextResponse.json(
      { message: "Enter a positive GBP amount and a valid future due date." },
      { status: 400 },
    );
  }

  const { projectId } = await params;
  if (!projectId || projectId.length > 128) {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    await lockProjectWorkflow(transaction, projectId);
    await lockInvoiceNumber(transaction, parsed.data.invoiceNumber);
    const project = await transaction.project.findUnique({
      where: { id: projectId },
      select: { id: true, clientId: true, organizationId: true, status: true },
    });
    if (!project) {
      return { kind: "project_not_found" as const };
    }
    if (project.status !== "completed") {
      return { kind: "project_incomplete" as const };
    }

    const existing = await transaction.invoice.findUnique({
      where: { invoiceNumber: parsed.data.invoiceNumber },
      select: {
        id: true,
        projectId: true,
        amount: true,
        currency: true,
        dueAt: true,
      },
    });
    if (existing) {
      const isRetry = existing.projectId === project.id &&
        existing.amount.toFixed(2) === amount &&
        existing.currency === "GBP" &&
        existing.dueAt?.getTime() === dueAt?.getTime();
      return isRetry
        ? { kind: "existing" as const, id: existing.id }
        : { kind: "invoice_number_conflict" as const };
    }

    const invoice = await transaction.invoice.create({
      data: {
        projectId: project.id,
        clientId: project.clientId,
        organizationId: project.organizationId,
        invoiceNumber: parsed.data.invoiceNumber,
        amount,
        currency: "GBP",
        status: "draft",
        dueAt,
      },
      select: { id: true },
    });
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "invoice.draft_created",
        entityType: "invoice",
        entityId: invoice.id,
        details: {
          projectId: project.id,
          invoiceNumber: parsed.data.invoiceNumber,
          amount,
          currency: "GBP",
        },
      },
    });
    return { kind: "created" as const, id: invoice.id };
  });

  if (outcome.kind === "project_not_found") {
    return NextResponse.json({ message: "Project was not found." }, { status: 404 });
  }
  if (outcome.kind === "project_incomplete") {
    return NextResponse.json(
      { message: "Invoices can only be drafted after the project is completed." },
      { status: 409 },
    );
  }
  if (outcome.kind === "invoice_number_conflict") {
    return NextResponse.json({ message: "That invoice number is already in use." }, { status: 409 });
  }
  return NextResponse.json(
    {
      id: outcome.id,
      message: outcome.kind === "created" ? "Draft invoice created." : "This draft invoice already exists.",
    },
    { status: outcome.kind === "created" ? 201 : 200 },
  );
}
