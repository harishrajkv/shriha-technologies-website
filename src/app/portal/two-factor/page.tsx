import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminTwoFactorForm from "@/components/admin-two-factor-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getAuthenticatedPortalSession, type PortalUser } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const instant = false;

export const metadata: Metadata = {
  title: "Secure sign-in",
  robots: { index: false, follow: false },
};

export default async function PortalTwoFactorPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return (
      <main className="portal-auth-page">
        <div className="portal-auth-container">
          <PortalSetupNotice message={setupIssue} />
        </div>
      </main>
    );
  }

  const session = await getAuthenticatedPortalSession();
  if (session) {
    const user = session.user as typeof session.user & PortalUser;
    if (user.role !== "admin") {
      redirect("/portal");
    }
    if (user.twoFactorEnabled) {
      redirect("/portal/admin");
    }
  }

  return (
    <main className="portal-auth-page">
      <div className="portal-auth-container">
        <AdminTwoFactorForm mode={session ? "setup" : "challenge"} />
      </div>
    </main>
  );
}
