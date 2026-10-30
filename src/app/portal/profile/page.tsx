import type { Metadata } from "next";
import PortalProfileForm from "@/components/portal-profile-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import { PortalRole, requirePortalRole } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const metadata: Metadata = {
  title: "Profile",
  robots: { index: false, follow: false },
};

export default async function PortalProfilePage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const { user } = await requirePortalRole(["client", "freelancer", "admin"]);
  const role = user.role as PortalRole;

  return (
    <PortalShell name={user.name} role={role}>
      <div className="portal-page-heading">
        <p className="eyebrow">Account settings</p>
        <h1>Your profile.</h1>
        <p>Keep your contact details up to date.</p>
      </div>
      <PortalProfileForm
        email={user.email}
        name={user.name}
        organizationName={user.organizationName}
        phoneNumber={user.phoneNumber}
      />
    </PortalShell>
  );
}
