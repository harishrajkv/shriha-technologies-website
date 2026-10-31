import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function lockQuotationRequest(
  transaction: Prisma.TransactionClient,
  quoteRequestId: string,
) {
  const lockKey = `shriha:quotation:${quoteRequestId}`;
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}

export async function lockQuotationIdempotencyKey(
  transaction: Prisma.TransactionClient,
  idempotencyKey: string,
) {
  const lockKey = `shriha:quotation-idempotency:${idempotencyKey}`;
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}
