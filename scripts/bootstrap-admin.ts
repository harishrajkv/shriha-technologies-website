import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { assertAuthConfigured, getAuth } from "@/lib/auth";
import { withAuthEmailDeliveryTracking } from "@/lib/auth-email-delivery";
import { assertMicrosoftGraphConfigured } from "@/lib/microsoft-graph-mail";
import { assertDatabaseConfigured, prisma } from "@/lib/prisma";
import { canBootstrapAdmin } from "@/lib/portal-policy";

async function main() {
  assertDatabaseConfigured();
  assertAuthConfigured();
  assertMicrosoftGraphConfigured();

  const allowedEmails = new Set(
    (process.env.INITIAL_ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );
  if (allowedEmails.size === 0) {
    throw new Error(
      "Set INITIAL_ADMIN_EMAILS to the approved administrator email addresses before bootstrapping.",
    );
  }

  const terminal = createInterface({ input: stdin, output: stdout });
  try {
    const name = (await terminal.question("Administrator name: ")).trim();
    const email = (await terminal.question("Approved administrator email: "))
      .trim()
      .toLowerCase();

    if (!name || !allowedEmails.has(email)) {
      throw new Error("The name is required and the email must be on the approved list.");
    }

    const outcome = await prisma.$transaction(async (transaction) => {
      await transaction.$queryRaw`SELECT pg_advisory_xact_lock(7304501002::bigint)`;

      const existingAdminCount = await transaction.user.count({
        where: { role: "admin" },
      });
      if (!canBootstrapAdmin(existingAdminCount, allowedEmails.size)) {
        throw new Error("All allowlisted administrator accounts have already been created.");
      }

      const existingUser = await transaction.user.findUnique({
        where: { email },
        select: { id: true },
      });
      if (existingUser) {
        throw new Error("An account already exists for that email address.");
      }

      const tracked = await withAuthEmailDeliveryTracking(() =>
        getAuth().api.signUpEmail({
          body: {
            name,
            email,
            password: randomBytes(48).toString("base64url"),
            role: "client",
          },
        }),
      );
      if (tracked.deliveryFailed) {
        await transaction.user.deleteMany({
          where: {
            id: tracked.result.user.id,
            emailVerified: false,
            role: "client",
          },
        });
        return { deliveryFailed: true };
      }

      await transaction.user.update({
        where: { id: tracked.result.user.id },
        data: { role: "admin", approvalStatus: "approved" },
      });
      await transaction.auditLog.create({
        data: {
          actorId: tracked.result.user.id,
          action: "admin.bootstrap",
          entityType: "user",
          entityId: tracked.result.user.id,
          details: { email },
        },
      });

      return { deliveryFailed: false };
    }, { maxWait: 10_000, timeout: 120_000 });
    if (outcome.deliveryFailed) {
      throw new Error("Administrator bootstrap stopped because verification email delivery failed.");
    }

    stdout.write(
      "Administrator created. Verify the email, then use the portal password-reset flow to set a password.\n",
    );
  } finally {
    terminal.close();
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Admin bootstrap failed.";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
