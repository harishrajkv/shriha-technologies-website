import type { Metadata } from "next";
import PortalAuthForm from "@/components/portal-auth-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const metadata: Metadata = {
  title: "Administrator Sign In",
  robots: { index: false, follow: false },
};

export default function AdministratorLoginPage() {
  const setupIssue = getPortalSetupIssue();
  return (
    <main className="portal-auth-page">
      <div className="portal-auth-container">
        {setupIssue && <PortalSetupNotice message={setupIssue} />}
        <PortalAuthForm mode="login" />
      </div>
    </main>
  );
}
