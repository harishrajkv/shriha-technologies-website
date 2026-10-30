import "server-only";
import { betterAuth, type User } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { twoFactor } from "better-auth/plugins";
import { z } from "zod";
import { trackAuthEmailDelivery } from "@/lib/auth-email-delivery";
import { sendMicrosoftGraphMail } from "@/lib/microsoft-graph-mail";
import { AUTH_RATE_LIMIT_WINDOW_MS } from "@/lib/portal-rate-limit-policy";
import { buildAuthSessionAuditData } from "@/lib/auth-audit";
import { prisma } from "@/lib/prisma";

function getAuthConfiguration() {
  const secret = process.env.BETTER_AUTH_SECRET;
  const baseURL = process.env.BETTER_AUTH_URL;

  if (!secret || secret.length < 32) {
    throw new Error(
      "Authentication is not configured. Set BETTER_AUTH_SECRET to a high-entropy secret of at least 32 characters.",
    );
  }
  if (!baseURL) {
    throw new Error("Authentication is not configured. Set BETTER_AUTH_URL.");
  }

  return { secret, baseURL };
}

export function assertAuthConfigured() {
  getAuthConfiguration();
}

function createAuth() {
  const { secret, baseURL } = getAuthConfiguration();
  return betterAuth({
    appName: "Shriha Technologies",
    baseURL,
    secret,
    database: prismaAdapter(prisma, { provider: "postgresql" }),
    trustedOrigins: [baseURL],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 12,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        await trackAuthEmailDelivery(sendMicrosoftGraphMail({
          to: user.email,
          subject: "Reset your Shriha Technologies password",
          text: `Use this link to reset your password. It expires in one hour.\n\n${url}\n\nIf you did not request a reset, you can ignore this message.`,
        }));
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: 60 * 60,
      sendVerificationEmail: async ({ user, url }) => {
        await trackAuthEmailDelivery(sendMicrosoftGraphMail({
          to: user.email,
          subject: "Verify your Shriha Technologies email",
          text: `Verify your email address using this link. It expires in one hour.\n\n${url}\n\nIf you did not create an account, you can ignore this message.`,
        }));
      },
    },
    user: {
      additionalFields: {
        role: {
          type: "string",
          required: true,
          defaultValue: "client",
          validator: { input: z.enum(["client", "freelancer"]) },
        },
        approvalStatus: {
          type: "string",
          required: true,
          defaultValue: "approved",
          input: false,
        },
        organizationName: {
          type: "string",
          required: false,
          validator: { input: z.string().trim().max(160) },
        },
        phoneNumber: {
          type: "string",
          required: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      session: {
        create: {
          after: async (session, context) => {
            try {
              await prisma.auditLog.create({
                data: buildAuthSessionAuditData("created", session),
              });
            } catch (error) {
              const message = "Failed to persist authentication session audit event.";
              const errorName = error instanceof Error ? error.name : "UnknownError";
              if (context) {
                context.context.logger.error(message, { errorName });
              } else {
                console.error(message, { errorName });
              }
            }
          },
        },
        delete: {
          after: async (session, context) => {
            try {
              await prisma.auditLog.create({
                data: buildAuthSessionAuditData("deleted", session),
              });
            } catch (error) {
              const message = "Failed to persist authentication session audit event.";
              const errorName = error instanceof Error ? error.name : "UnknownError";
              if (context) {
                context.context.logger.error(message, { errorName });
              } else {
                console.error(message, { errorName });
              }
            }
          },
        },
      },
      user: {
        create: {
          before: async (user: User & Record<string, unknown>) => ({
            data: {
              ...user,
              approvalStatus: user.role === "freelancer" ? "pending" : "approved",
            },
          }),
          after: async (user: User & Record<string, unknown>, context) => {
            if (user.role !== "client") {
              return;
            }

            const requestedName =
              typeof user.organizationName === "string" ? user.organizationName.trim() : "";
            const name = requestedName || user.name.trim() || user.email;

            try {
              await prisma.$transaction(async (transaction) => {
                const organization = await transaction.organization.create({
                  data: {
                    name,
                    memberships: {
                      create: { userId: user.id, role: "owner" },
                    },
                  },
                  select: { id: true },
                });

                await transaction.auditLog.create({
                  data: {
                    actorId: user.id,
                    action: "organization.created",
                    entityType: "organization",
                    entityId: organization.id,
                  },
                });
              });
            } catch (error) {
              const message = "Client organization provisioning failed after account creation.";
              const errorName = error instanceof Error ? error.name : "UnknownError";
              if (context) {
                context.context.logger.error(message, { errorName });
              } else {
                console.error(message, { errorName });
              }
              throw error;
            }
          },
        },
        update: {
          before: async (user: Partial<User> & Record<string, unknown>) => {
            if ("role" in user || "approvalStatus" in user) {
              return false;
            }
          },
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: AUTH_RATE_LIMIT_WINDOW_MS / 1000, max: 5 },
        "/sign-up/email": { window: AUTH_RATE_LIMIT_WINDOW_MS / 1000, max: 5 },
        "/request-password-reset": { window: AUTH_RATE_LIMIT_WINDOW_MS / 1000, max: 3 },
        "/send-verification-email": { window: AUTH_RATE_LIMIT_WINDOW_MS / 1000, max: 3 },
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === "production",
      defaultCookieAttributes: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      },
    },
    plugins: [
      twoFactor({
        issuer: "Shriha Technologies Ltd",
        skipVerificationOnEnable: false,
        accountLockout: {
          enabled: true,
          maxFailedAttempts: 5,
          durationSeconds: 900,
        },
      }),
    ],
  });
}

let authInstance: ReturnType<typeof createAuth> | undefined;

export function getAuth() {
  if (!authInstance) {
    authInstance = createAuth();
  }
  return authInstance;
}
