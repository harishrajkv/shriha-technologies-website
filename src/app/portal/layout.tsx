import { Suspense } from "react";
import { connection } from "next/server";

export const instant = false;

async function PortalRequestContent({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  return children;
}

export default function PortalLayout({
  children,
}: LayoutProps<"/portal">) {
  return (
    <Suspense
      fallback={
        <main className="portal-main">
          <div className="section-wrap">
            <p aria-live="polite" className="portal-empty">Loading secure portal…</p>
          </div>
        </main>
      }
    >
      <PortalRequestContent>{children}</PortalRequestContent>
    </Suspense>
  );
}
