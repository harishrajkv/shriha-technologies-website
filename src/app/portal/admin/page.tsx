import type { Metadata } from "next";
import Link from "next/link";
import FreelancerApprovalActions from "@/components/freelancer-approval-actions";
import OrganizationMembershipManager from "@/components/organization-membership-manager";
import ProjectAssignmentForm from "@/components/project-assignment-form";
import QuoteRequestAdminActions from "@/components/quote-request-admin-actions";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import { requirePortalRole } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import {
  getAllowedQuoteRequestTransitions,
  openQuoteRequestStatuses,
} from "@/lib/portal-policy";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminPortalPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const { user } = await requirePortalRole(["admin"]);
  const [
    clientCount,
    freelancerCount,
    adminCount,
    projectCount,
    quoteRequestCount,
    pendingApprovalCount,
    pendingFreelancers,
    approvedFreelancers,
    recentProjects,
    recentQuoteRequests,
    recentUsers,
    recentAudit,
    organizations,
    eligibleClients,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "client" } }),
    prisma.user.count({ where: { role: "freelancer" } }),
    prisma.user.count({ where: { role: "admin" } }),
    prisma.project.count(),
    prisma.quoteRequest.count({ where: { status: { in: [...openQuoteRequestStatuses] } } }),
    prisma.user.count({ where: { role: "freelancer", approvalStatus: "pending", emailVerified: true } }),
    prisma.user.findMany({
      where: { role: "freelancer", approvalStatus: "pending", emailVerified: true },
      select: { id: true, name: true, email: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 20,
    }),
    prisma.user.findMany({
      where: { role: "freelancer", approvalStatus: "approved", emailVerified: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.project.findMany({
      include: {
        assignments: {
          include: { freelancer: { select: { id: true, name: true } } },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.quoteRequest.findMany({
      include: { client: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.user.findMany({
      select: { id: true, name: true, email: true, role: true, approvalStatus: true, emailVerified: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.auditLog.findMany({
      select: { id: true, action: true, entityType: true, entityId: true, createdAt: true, actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.organization.findMany({
      select: {
        id: true,
        name: true,
        memberships: {
          select: {
            id: true,
            role: true,
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { name: "asc" },
      take: 50,
    }),
    prisma.user.findMany({
      where: { role: "client", emailVerified: true },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
  ]);

  return (
    <PortalShell name={user.name} role="admin">
      <div className="portal-page-heading">
        <p className="eyebrow">Admin console / Overview</p>
        <h1>Operations at a glance.</h1>
        <p>Live totals and account activity from the portal database.</p>
      </div>
      <div className="portal-stat-grid">
        <article className="portal-stat-card"><span>CLIENT ACCOUNTS</span><strong>{clientCount}</strong></article>
        <article className="portal-stat-card"><span>FREELANCERS</span><strong>{freelancerCount}</strong></article>
        <article className="portal-stat-card"><span>ADMIN ACCOUNTS</span><strong>{adminCount}</strong></article>
        <article className="portal-stat-card"><span>PROJECTS</span><strong>{projectCount}</strong></article>
      </div>
      <div className="portal-stat-grid portal-stat-grid-two">
        <article className="portal-stat-card"><span>OPEN QUOTE REQUESTS</span><strong>{quoteRequestCount}</strong></article>
        <article className="portal-stat-card"><span>FREELANCERS AWAITING REVIEW</span><strong>{pendingApprovalCount}</strong></article>
      </div>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div>
            <p className="eyebrow">Quote management</p>
            <h2>Recent quotation requests</h2>
          </div>
        </div>
        <p className="portal-field-hint">
          This tracks request status only; pricing and customer responses are not stored in the portal.
        </p>
        {recentQuoteRequests.length === 0 ? (
          <p className="portal-empty">Quotation requests will appear here when submitted.</p>
        ) : (
          <div className="portal-record-list">
            {recentQuoteRequests.map((quoteRequest) => (
              <article className="portal-record portal-admin-record" key={quoteRequest.id}>
                <div>
                  <h3>{quoteRequest.title}</h3>
                  <p>
                    {quoteRequest.client.name} · Submitted{" "}
                    {quoteRequest.createdAt.toLocaleDateString("en-GB")}
                  </p>
                  <details className="portal-record-details">
                    <summary>View request details</summary>
                    <p>{quoteRequest.description}</p>
                  </details>
                </div>
                <span className="portal-status">{quoteRequest.status.replaceAll("_", " ")}</span>
                <QuoteRequestAdminActions
                  nextStatuses={getAllowedQuoteRequestTransitions(quoteRequest.status)}
                  quoteRequestId={quoteRequest.id}
                />
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div>
            <p className="eyebrow">Project operations</p>
            <h2>Freelancer assignments</h2>
          </div>
        </div>
        {recentProjects.length === 0 ? (
          <p className="portal-empty">Projects will appear here when created.</p>
        ) : (
          <div className="portal-record-list">
            {recentProjects.map((project) => {
              const assignedFreelancerIds = new Set(
                project.assignments.map((assignment) => assignment.freelancer.id),
              );
              const availableFreelancers = approvedFreelancers.filter(
                (freelancer) => !assignedFreelancerIds.has(freelancer.id),
              );

              return (
                <article className="portal-record portal-admin-record" key={project.id}>
                  <div>
                    <h3>{project.title}</h3>
                    <p>Project status: {project.status}</p>
                    {project.assignments.length > 0 && (
                      <p>
                        Assigned: {project.assignments
                          .map((assignment) => assignment.freelancer.name)
                          .join(", ")}
                      </p>
                    )}
                  </div>
                  <ProjectAssignmentForm
                    freelancers={availableFreelancers}
                    projectId={project.id}
                  />
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div>
            <p className="eyebrow">Organization access</p>
            <h2>Client organizations and memberships</h2>
          </div>
        </div>
        <p className="portal-field-hint">
          Members can access shared company projects, quotation requests, deliverables, and invoices.
          Only administrators can change membership; no invitation emails are sent.
        </p>
        <OrganizationMembershipManager clients={eligibleClients} organizations={organizations} />
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div><p className="eyebrow">Freelancer onboarding</p><h2>Verified accounts awaiting review</h2></div>
        </div>
        {pendingFreelancers.length === 0 ? (
          <p className="portal-empty">There are no verified freelancer accounts awaiting approval.</p>
        ) : (
          <div className="portal-record-list">
            {pendingFreelancers.map((freelancer) => (
              <article className="portal-record portal-admin-record" key={freelancer.id}>
                <div><h3>{freelancer.name}</h3><p>{freelancer.email} · Registered {freelancer.createdAt.toLocaleDateString("en-GB")}</p></div>
                <FreelancerApprovalActions userId={freelancer.id} />
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="portal-two-column">
        <section className="portal-panel">
          <div className="portal-panel-heading"><div><p className="eyebrow">User management</p><h2>Recent accounts</h2></div></div>
          <div className="portal-record-list">
            {recentUsers.map((account) => (
              <article className="portal-record" key={account.id}>
                <div>
                  <h3>{account.name}</h3>
                  <p>{account.email} · {account.emailVerified ? "Verified" : "Unverified"}</p>
                </div>
                <span className="portal-status">{account.role}{account.role === "freelancer" ? ` / ${account.approvalStatus}` : ""}</span>
              </article>
            ))}
          </div>
        </section>
        <section className="portal-panel">
          <div className="portal-panel-heading">
            <div><p className="eyebrow">Audit log</p><h2>Recent activity</h2></div>
            <Link className="portal-inline-action" href="/portal/admin/audit">View full history</Link>
          </div>
          {recentAudit.length === 0 ? (
            <p className="portal-empty">Recorded administrator and portal actions will appear here.</p>
          ) : (
            <div className="portal-record-list">
              {recentAudit.map((entry) => (
                <article className="portal-record" key={entry.id}>
                  <div>
                    <h3>{entry.action}</h3>
                    <p>{entry.actor?.name ?? "System"} · {entry.entityType} · {entry.createdAt.toLocaleString("en-GB")}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
