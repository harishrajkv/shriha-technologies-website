import { redirect } from "next/navigation";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getPortalSession } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const instant = false;

export default async function PendingApprovalPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const session = await getPortalSession();
  if (!session) {
    redirect("/portal/login");
  }
  if (session.user.role !== "freelancer") {
    redirect("/portal");
  }
  if (session.user.approvalStatus === "approved") {
    redirect("/portal/freelancer");
  }

  return (
    <main className="portal-auth-page">
      <section className="portal-setup-notice">
        <p className="eyebrow">Freelancer account review</p>
        <h1>Your application is awaiting approval.</h1>
        <p>
          Your email is verified. An administrator will review your account
          before freelancer workspace access is enabled.
        </p>
        <a className="text-link" href="/portal/logout">Sign out <span aria-hidden="true">↗</span></a>
      </section>
    </main>
  );
}
