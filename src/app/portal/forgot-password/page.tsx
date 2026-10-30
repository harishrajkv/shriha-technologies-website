import type { Metadata } from "next";
import PortalAuthForm from "@/components/portal-auth-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getEmailDeliverySetupIssue, getPortalSetupIssue } from "@/lib/portal-config";

export const metadata: Metadata = {
  title: "Reset Password",
  robots: { index: false, follow: false },
};

export default function ForgotPasswordPage() {
  const setupIssue = getPortalSetupIssue();
  const emailIssue = getEmailDeliverySetupIssue();
  return (
    <main className="portal-auth-page">
      <div className="portal-auth-container">
        {setupIssue && <PortalSetupNotice message={setupIssue} />}
        <PortalAuthForm disabledReason={setupIssue ?? emailIssue ?? undefined} mode="forgot" />
      </div>
    </main>
  );
}
