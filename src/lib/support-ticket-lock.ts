import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function lockSupportTicket(
  transaction: Prisma.TransactionClient,
  ticketId: string,
) {
  const lockKey = `shriha:support-ticket:${ticketId}`;
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}
