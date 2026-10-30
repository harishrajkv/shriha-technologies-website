import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import {
  mayJoinOrganization,
  mayRemoveOrganizationMember,
} from "@/lib/organization-policy";
import { mayAccessAdminPortal } from "@/lib/portal-policy";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const memberActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("add"),
    userId: z.string().min(1).max(128),
    role: z.enum(["owner", "member"]),
  }),
  z.object({
    action: z.literal("remove"),
    userId: z.string().min(1).max(128),
  }),
]);

type OrganizationMembersRouteProps = {
  params: Promise<{ organizationId: string }>;
};

export async function PATCH(request: Request, { params }: OrganizationMembersRouteProps) {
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

  const retryAfter = await checkPortalRateLimit(
    session.user.id,
    "admin-organization-membership",
  );
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const body = await readJsonBody(request);
  if (!body.ok) {
    return NextResponse.json(
      { message: body.status === 413 ? "Request body is too large." : "Invalid membership request." },
      { status: body.status },
    );
  }

  const parsed = memberActionSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the membership details." }, { status: 400 });
  }

  const { organizationId } = await params;
  if (!organizationId || organizationId.length > 128) {
    return NextResponse.json({ message: "Organization was not found." }, { status: 404 });
  }

  const outcome = await prisma.$transaction(async (transaction) => {
    const lockKey = `shriha:organization-membership:${organizationId}`;
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;

    const organization = await transaction.organization.findUnique({
      where: { id: organizationId },
      select: { id: true },
    });
    if (!organization) {
      return "organization_missing";
    }

    if (parsed.data.action === "add") {
      const target = await transaction.user.findUnique({
        where: { id: parsed.data.userId },
        select: { id: true, role: true, emailVerified: true },
      });
      if (!target || !mayJoinOrganization(target.role, target.emailVerified)) {
        return "client_unavailable";
      }

      const existing = await transaction.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId,
            userId: target.id,
          },
        },
        select: { id: true },
      });
      if (existing) {
        return "already_member";
      }

      const membership = await transaction.organizationMember.create({
        data: {
          organizationId,
          userId: target.id,
          role: parsed.data.role,
        },
        select: { id: true },
      });
      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "organization.member_added",
          entityType: "organizationMember",
          entityId: membership.id,
          details: {
            organizationId,
            userId: target.id,
            role: parsed.data.role,
          },
        },
      });
      return "added";
    }

    const membership = await transaction.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: parsed.data.userId,
        },
      },
      select: { id: true, role: true },
    });
    if (!membership) {
      return "not_member";
    }

    const ownerCount = membership.role === "owner"
      ? await transaction.organizationMember.count({
          where: { organizationId, role: "owner" },
        })
      : 0;
    if (!mayRemoveOrganizationMember(membership.role, ownerCount)) {
      return "last_owner";
    }

    await transaction.organizationMember.delete({
      where: {
        organizationId_userId: {
          organizationId,
          userId: parsed.data.userId,
        },
      },
    });
    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "organization.member_removed",
        entityType: "organizationMember",
        entityId: membership.id,
        details: { organizationId, userId: parsed.data.userId, role: membership.role },
      },
    });
    return "removed";
  });

  if (outcome === "organization_missing") {
    return NextResponse.json({ message: "Organization was not found." }, { status: 404 });
  }
  if (outcome === "client_unavailable") {
    return NextResponse.json(
      { message: "Only verified client accounts can be assigned." },
      { status: 404 },
    );
  }
  if (outcome === "already_member") {
    return NextResponse.json({ message: "That account is already a member." }, { status: 409 });
  }
  if (outcome === "not_member") {
    return NextResponse.json({ message: "That account is not a member." }, { status: 409 });
  }
  if (outcome === "last_owner") {
    return NextResponse.json(
      { message: "An organization must keep at least one owner." },
      { status: 409 },
    );
  }

  return NextResponse.json({
    message: outcome === "added" ? "Organization member added." : "Organization member removed.",
  });
}
