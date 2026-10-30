"use client";

import { useEffect } from "react";
import { authClient } from "@/lib/auth-client";

export default function PortalLogout() {
  useEffect(() => {
    void authClient.signOut().then(() => {
      window.location.replace("/portal/login");
    });
  }, []);

  return (
    <main className="portal-main">
      <div className="portal-setup-notice">
        <p className="eyebrow">Signing out</p>
        <h1>Ending your secure session.</h1>
      </div>
    </main>
  );
}
