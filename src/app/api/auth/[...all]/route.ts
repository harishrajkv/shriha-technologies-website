import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { withAuthEmailDeliveryTracking } from "@/lib/auth-email-delivery";
import {
  getEmailDeliverySetupIssue,
  getPortalSetupIssue,
} from "@/lib/portal-config";
import { registrationSchema } from "@/lib/portal-validation";
import { prisma } from "@/lib/prisma";

function setupResponse() {
  const issue = getPortalSetupIssue();
  return issue
    ? Response.json({ message: issue }, { status: 503 })
    : null;
}

export async function GET(request: Request) {
  const response = setupResponse();
  if (response) {
    return response;
  }
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  const response = setupResponse();
  if (response) {
    return response;
  }

  const handler = toNextJsHandler(getAuth()).POST;
  const pathname = new URL(request.url).pathname;
  if (pathname.endsWith("/sign-up/email")) {
    const emailIssue = getEmailDeliverySetupIssue();
    if (emailIssue) {
      return Response.json({ message: emailIssue }, { status: 503 });
    }

    let payload: unknown;
    try {
      payload = await request.clone().json();
    } catch {
      return Response.json({ message: "Check the registration details." }, { status: 400 });
    }

    const parsed = registrationSchema.safeParse(payload);
    if (!parsed.success) {
      return Response.json({ message: "Check the registration details." }, { status: 400 });
    }

    const validatedRequest = new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: JSON.stringify(parsed.data),
      redirect: request.redirect,
      signal: request.signal,
    });
    const tracked = await withAuthEmailDeliveryTracking(() => handler(validatedRequest));
    if (tracked.deliveryFailed) {
      if (tracked.result.ok) {
        const responsePayload: unknown = await tracked.result.clone().json();
        if (
          typeof responsePayload === "object" &&
          responsePayload !== null &&
          "user" in responsePayload &&
          typeof responsePayload.user === "object" &&
          responsePayload.user !== null &&
          "id" in responsePayload.user &&
          typeof responsePayload.user.id === "string" &&
          "emailVerified" in responsePayload.user &&
          responsePayload.user.emailVerified === false
        ) {
          await prisma.user.deleteMany({
            where: {
              id: responsePayload.user.id,
              emailVerified: false,
              role: { in: ["client", "freelancer"] },
            },
          });
        }
      }

      return Response.json(
        { message: "Registration could not be completed because verification email delivery failed." },
        { status: 503 },
      );
    }
    return tracked.result;
  }

  const tracked = await withAuthEmailDeliveryTracking(() => handler(request));
  if (tracked.deliveryFailed) {
    return Response.json(
      { message: "Email delivery failed. Please try again later." },
      { status: 503 },
    );
  }
  return tracked.result;
}
