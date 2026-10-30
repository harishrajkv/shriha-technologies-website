import type { Metadata } from "next";
import PortalLogout from "@/components/portal-logout";

export const metadata: Metadata = {
  title: "Signing Out",
  robots: { index: false, follow: false },
};

export default function PortalLogoutPage() {
  return <PortalLogout />;
}
