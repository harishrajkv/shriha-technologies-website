import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function lockInvoiceNumber(
  transaction: Prisma.TransactionClient,
  invoiceNumber: string,
) {
  const lockKey = `shriha:invoice-number:${invoiceNumber}`;
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}
