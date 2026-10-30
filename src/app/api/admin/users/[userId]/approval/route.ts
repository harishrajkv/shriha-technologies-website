import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const approvalSchema = z.object({
  decision: z.enum(["approve", "reject"]),
});

type ApprovalRouteProps = {
  params: Promise<{ userId: string }>;
};

export async function PATCH(request: Request, { params }: ApprovalRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(session.user.id, "admin-freelancer-approval");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid approval request." },
      { status: body.status },
    );
  }

  const parsed = approvalSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Choose an approval decision." }, { status: 400 });
  }

  const { userId } = await params;
  const nextStatus = parsed.data.decision === "approve" ? "approved" : "rejected";
  const updated = await prisma.$transaction(async (transaction) => {
    const result = await transaction.user.updateMany({
      where: {
        id: userId,
        role: "freelancer",
        approvalStatus: "pending",
        emailVerified: true,
      },
      data: { approvalStatus: nextStatus },
    });

    if (result.count !== 1) {
      return false;
    }

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: `freelancer.${parsed.data.decision}d`,
        entityType: "user",
        entityId: userId,
        details: { approvalStatus: nextStatus },
      },
    });

    return true;
  });

  if (!updated) {
    return NextResponse.json(
      { message: "This account is not awaiting approval or has not verified its email." },
      { status: 409 },
    );
  }

  return NextResponse.json({ message: `Freelancer account ${nextStatus}.` });
}
