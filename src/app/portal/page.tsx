import { redirect } from "next/navigation";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getAuthenticatedPortalSession, type PortalUser } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { mayAccessAdminPortal } from "@/lib/portal-policy";

export const instant = false;

export default async function PortalLandingPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const session = await getAuthenticatedPortalSession();
  if (!session) {
    redirect("/portal/login");
  }

  const user = session.user as typeof session.user & PortalUser;
  if (user.role === "admin" && !mayAccessAdminPortal(user.role, user.twoFactorEnabled)) {
    redirect("/portal/two-factor");
  }

  if (
    user.role === "freelancer" &&
    user.approvalStatus !== "approved"
  ) {
    redirect("/portal/pending-approval");
  }

  if (user.role === "admin") {
    redirect("/portal/admin");
  }
  if (user.role === "freelancer") {
    redirect("/portal/freelancer");
  }
  if (user.role === "client") {
    redirect("/portal/client");
  }

  redirect("/portal/login");
}
