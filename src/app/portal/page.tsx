import { redirect } from "next/navigation";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const instant = false;

export default async function PortalLandingPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const session = await getPortalSession();
  if (!session) {
    redirect("/portal/login");
  }

  if (
    session.user.role === "freelancer" &&
    session.user.approvalStatus !== "approved"
  ) {
    redirect("/portal/pending-approval");
  }

  if (session.user.role === "admin") {
    redirect("/portal/admin");
  }
  if (session.user.role === "freelancer") {
    redirect("/portal/freelancer");
  }
  if (session.user.role === "client") {
    redirect("/portal/client");
  }

  redirect("/portal/login");
}
