import type { Metadata } from "next";
import PortalAuthForm from "@/components/portal-auth-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const instant = false;

export const metadata: Metadata = {
  title: "Choose a New Password",
  robots: { index: false, follow: false },
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const setupIssue = getPortalSetupIssue();
  return (
    <main className="portal-auth-page">
      <div className="portal-auth-container">
        {setupIssue && <PortalSetupNotice message={setupIssue} />}
        <PortalAuthForm mode="reset" token={Array.isArray(token) ? token[0] : token} />
      </div>
    </main>
  );
}
