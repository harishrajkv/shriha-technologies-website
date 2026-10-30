import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { assertDatabaseConfigured } from "@/lib/prisma";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal, mayAccessPortal } from "@/lib/portal-policy";

export const portalRoles = ["client", "freelancer", "admin"] as const;
export type PortalRole = (typeof portalRoles)[number];

export type PortalUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  approvalStatus: string;
  organizationName: string | null;
  phoneNumber: string | null;
  twoFactorEnabled: boolean;
};

export async function getAuthenticatedPortalSession() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    throw new Error(setupIssue);
  }

  assertDatabaseConfigured();
  const { getAuth } = await import("@/lib/auth");
  const auth = getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user.emailVerified ? session : null;
}

export async function getPortalSession() {
  const session = await getAuthenticatedPortalSession();
  if (!session) {
    return null;
  }

  const user = session.user as typeof session.user & PortalUser;
  return user.role !== "admin" || mayAccessAdminPortal(user.role, user.twoFactorEnabled)
    ? session
    : null;
}

export async function requirePortalRole(allowedRoles: PortalRole[]) {
  const session = await getAuthenticatedPortalSession();
  if (!session) {
    redirect("/portal/login");
  }

  const user = session.user as typeof session.user & PortalUser;
  if (user.role === "admin" && !mayAccessAdminPortal(user.role, user.twoFactorEnabled)) {
    redirect("/portal/two-factor");
  }

  const permittedRole = allowedRoles.find((role) =>
    mayAccessPortal(user.role, user.approvalStatus, user.emailVerified, role),
  );
  if (!permittedRole) {
    if (user.role === "freelancer" && user.approvalStatus !== "approved") {
      redirect("/portal/pending-approval");
    }
    redirect("/portal");
  }

  return { ...session, user };
}

export function isPortalRole(value: string): value is PortalRole {
  return portalRoles.includes(value as PortalRole);
}
