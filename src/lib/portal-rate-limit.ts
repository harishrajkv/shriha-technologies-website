import "server-only";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  decideRateLimitRequest,
  portalRateLimitPolicies,
  type PortalRateLimitAction,
} from "@/lib/portal-rate-limit-policy";

export async function checkPortalRateLimit(
  userId: string,
  action: PortalRateLimitAction,
) {
  const { limit, windowMs } = portalRateLimitPolicies[action];
  const key = `shriha:portal:${action}:${userId}`;

  return prisma.$transaction(async (transaction) => {
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;

    const now = BigInt(Date.now());
    const previous = await transaction.rateLimit.findUnique({
      where: { key },
      select: { count: true, lastRequest: true },
    });
    const decision = decideRateLimitRequest(previous, now, limit, windowMs);

    if (decision.allowed) {
      await transaction.rateLimit.upsert({
        where: { key },
        create: {
          key,
          count: decision.count,
          lastRequest: decision.lastRequest,
        },
        update: {
          count: decision.count,
          lastRequest: decision.lastRequest,
        },
      });
    }

    return decision.retryAfterSeconds;
  });
}

export function portalRateLimitResponse(retryAfterSeconds: number) {
  return NextResponse.json(
    { message: "Too many requests. Please try again later." },
    {
      status: 429,
      headers: { "Retry-After": String(retryAfterSeconds) },
    },
  );
}
