import type { Metadata } from "next";
import PortalAuthForm from "@/components/portal-auth-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getEmailDeliverySetupIssue, getPortalSetupIssue } from "@/lib/portal-config";

export const metadata: Metadata = {
  title: "Freelancer Registration",
  robots: { index: false, follow: false },
};

export default function FreelancerRegistrationPage() {
  const setupIssue = getPortalSetupIssue();
  const emailIssue = getEmailDeliverySetupIssue();
  return (
    <main className="portal-auth-page">
      <div className="portal-auth-container">
        {setupIssue && <PortalSetupNotice message={setupIssue} />}
        <PortalAuthForm disabledReason={setupIssue ?? emailIssue ?? undefined} mode="register" role="freelancer" />
      </div>
    </main>
  );
}
