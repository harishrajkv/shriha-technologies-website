import "server-only";
import type { Prisma } from "@/generated/prisma/client";

export async function lockProjectWorkflow(
  transaction: Prisma.TransactionClient,
  projectId: string,
) {
  const lockKey = `shriha:project-workflow:${projectId}`;
  await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
}
