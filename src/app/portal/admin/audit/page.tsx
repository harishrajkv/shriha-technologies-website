import type { Metadata } from "next";
import Link from "next/link";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import { parseAuditPageNumber } from "@/lib/audit-log-pagination";
import { requirePortalRole } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 50;

export const metadata: Metadata = {
  title: "Audit log",
  robots: { index: false, follow: false },
};

export const instant = false;

type AuditPageProps = {
  searchParams: Promise<{ page?: string | string[] }>;
};

export default async function AdminAuditPage({ searchParams }: AuditPageProps) {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const { user } = await requirePortalRole(["admin"]);
  const { page: requestedPage } = await searchParams;
  const requestedPageNumber = parseAuditPageNumber(requestedPage);
  const totalEntries = await prisma.auditLog.count();
  const totalPages = Math.max(1, Math.ceil(totalEntries / PAGE_SIZE));
  const page = Math.min(requestedPageNumber, totalPages);
  const entries = await prisma.auditLog.findMany({
    select: {
      id: true,
      action: true,
      entityType: true,
      createdAt: true,
      actor: { select: { name: true } },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  });

  return (
    <PortalShell name={user.name} role="admin">
      <div className="portal-page-heading">
        <p className="eyebrow">Admin console / Audit log</p>
        <h1>Activity history</h1>
        <p>Review recorded account, organization, and project actions.</p>
      </div>
      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div>
            <p className="eyebrow">Audit log</p>
            <h2>{totalEntries} recorded events</h2>
          </div>
          <span className="portal-status">Page {page} of {totalPages}</span>
        </div>
        {entries.length === 0 ? (
          <p className="portal-empty">No activity has been recorded yet.</p>
        ) : (
          <div className="portal-record-list">
            {entries.map((entry) => (
              <article className="portal-record" key={entry.id}>
                <div>
                  <h3>{entry.action}</h3>
                  <p>{entry.actor?.name ?? "System"} · {entry.entityType} · {entry.createdAt.toLocaleString("en-GB")}</p>
                </div>
              </article>
            ))}
          </div>
        )}
        {totalPages > 1 && (
          <nav aria-label="Audit log pages" className="portal-panel-heading">
            {page > 1 ? (
              <Link className="portal-inline-action" href={`/portal/admin/audit?page=${page - 1}`}>
                Newer activity
              </Link>
            ) : <span />}
            {page < totalPages && (
              <Link className="portal-inline-action" href={`/portal/admin/audit?page=${page + 1}`}>
                Older activity
              </Link>
            )}
          </nav>
        )}
      </section>
    </PortalShell>
  );
}
