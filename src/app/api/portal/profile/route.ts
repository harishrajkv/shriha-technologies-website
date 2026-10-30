import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { checkPortalRateLimit, portalRateLimitResponse } from "@/lib/portal-rate-limit";
import { prisma } from "@/lib/prisma";
import { readJsonBody } from "@/lib/request-json";
import { isTrustedRequestOrigin } from "@/lib/request-origin";

const profileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  organizationName: z.string().trim().max(160).nullable(),
  phoneNumber: z.string().trim().max(40).nullable(),
});

export async function PATCH(request: Request) {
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
      { message: body.status === 413 ? "Request body is too large." : "Invalid profile request." },
      { status: body.status },
    );
  }

  const parsed = profileSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json({ message: "Check the profile details." }, { status: 400 });
  }

  const session = await getPortalSession();
  if (!session) {
    return NextResponse.json({ message: "Sign in to update your profile." }, { status: 401 });
  }

  const retryAfter = await checkPortalRateLimit(session.user.id, "profile-update");
  if (retryAfter !== null) {
    return portalRateLimitResponse(retryAfter);
  }

  const user = await prisma.user.update({
    where: { id: session.user.id },
    data: parsed.data,
    select: {
      id: true,
      name: true,
      email: true,
      organizationName: true,
      phoneNumber: true,
    },
  });

  return NextResponse.json({ user });
}
