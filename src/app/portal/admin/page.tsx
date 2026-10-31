import type { Metadata } from "next";
import Link from "next/link";
import FreelancerApprovalActions from "@/components/freelancer-approval-actions";
import InvoiceDraftForm from "@/components/invoice-draft-form";
import InvoiceStatusActions from "@/components/invoice-status-actions";
import OrganizationMembershipManager from "@/components/organization-membership-manager";
import ProjectAssignmentForm from "@/components/project-assignment-form";
import ProjectWorkItemManager from "@/components/project-work-item-manager";
import QuotationAdminForm from "@/components/quotation-admin-form";
import QuoteRequestAdminActions from "@/components/quote-request-admin-actions";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import ProjectStatusActions from "@/components/project-status-actions";
import SupportTicketConversation from "@/components/support-ticket-conversation";
import SupportTicketStatusActions from "@/components/support-ticket-status-actions";
import { requirePortalRole } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import {
  getAllowedQuoteRequestTransitions,
  openQuoteRequestStatuses,
} from "@/lib/portal-policy";
import {
  getAdminSupportReplyStatus,
  getAllowedSupportTicketTransitions,
} from "@/lib/support-ticket-workflow";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Admin Console",
  robots: { index: false, follow: false },
};

export const instant = false;

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);
}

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
    recentInvoices,
    recentFreelancerPayments,
    supportTickets,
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
        milestones: {
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          take: 20,
          include: {
            tasks: {
              orderBy: { createdAt: "asc" },
              take: 30,
              include: {
                assignments: { include: { freelancer: { select: { name: true } } } },
              },
            },
          },
        },
        tasks: {
          where: { milestoneId: null },
          orderBy: { createdAt: "asc" },
          take: 30,
          include: {
            assignments: { include: { freelancer: { select: { name: true } } } },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
    }),
    prisma.quoteRequest.findMany({
      include: {
        client: { select: { name: true } },
        quotations: {
          orderBy: { revision: "desc" },
          take: 3,
        },
      },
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
    prisma.invoice.findMany({
      include: {
        project: { select: { title: true } },
        client: { select: { name: true } },
        organization: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.freelancerPayment.findMany({
      include: {
        project: { select: { title: true } },
        freelancer: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.supportTicket.findMany({
      orderBy: { updatedAt: "desc" },
      take: 30,
      include: {
        organization: { select: { name: true } },
        createdBy: { select: { name: true } },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 20,
          include: { author: { select: { name: true, role: true } } },
        },
      },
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
          Quotes are versioned and published to the client portal. No email, invoice, or payment is created.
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
                  {quoteRequest.quotations.map((quotation) => (
                    <p className="portal-field-hint" key={quotation.id}>
                      Revision {quotation.revision} · {formatCurrency(Number(quotation.totalAmount), quotation.currency)} · {quotation.status}
                    </p>
                  ))}
                </div>
                <span className="portal-status">{quoteRequest.status.replaceAll("_", " ")}</span>
                <QuoteRequestAdminActions
                  nextStatuses={getAllowedQuoteRequestTransitions(quoteRequest.status)}
                  quoteRequestId={quoteRequest.id}
                />
                {quoteRequest.status !== "closed" && (
                  <QuotationAdminForm quoteRequestId={quoteRequest.id} />
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div><p className="eyebrow">Client support</p><h2>Support queue</h2></div>
        </div>
        <p className="portal-field-hint">
          Replies are visible in the client portal. No email or external helpdesk integration is active.
        </p>
        {supportTickets.length === 0 ? (
          <p className="portal-empty">Support tickets will appear here when opened.</p>
        ) : (
          <div className="portal-record-list">
            {supportTickets.map((ticket) => (
              <article className="portal-record portal-admin-record" key={ticket.id}>
                <div className="support-ticket-details">
                  <h3>{ticket.title}</h3>
                  <p>{ticket.organization.name} · {ticket.category.replaceAll("_", " ")} · Opened by {ticket.createdBy.name}</p>
                  <SupportTicketConversation
                    allowReply={getAdminSupportReplyStatus(ticket.status) !== null}
                    messages={ticket.messages.map((message) => ({
                      id: message.id,
                      body: message.body,
                      createdAt: message.createdAt.toISOString(),
                      authorName: message.author.name,
                      authorRole: message.author.role,
                    }))}
                    replyUrl={`/api/admin/support-tickets/${encodeURIComponent(ticket.id)}/messages`}
                  />
                </div>
                <span className="portal-status">{ticket.status.replaceAll("_", " ")}</span>
                <SupportTicketStatusActions
                  nextStatuses={getAllowedSupportTicketTransitions(ticket.status)}
                  ticketId={ticket.id}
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
                project.assignments
                  .filter((assignment) => assignment.status === "invited" || assignment.status === "assigned")
                  .map((assignment) => assignment.freelancer.id),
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
                        Freelancer invitations: {project.assignments
                          .map((assignment) => `${assignment.freelancer.name} (${assignment.status})`)
                          .join(", ")}
                      </p>
                    )}
                  </div>
                  <div className="portal-record-actions">
                    {project.status === "planning" ? (
                      <ProjectAssignmentForm
                        freelancers={availableFreelancers}
                        projectId={project.id}
                      />
                    ) : (
                      <p className="portal-field-hint">Assignments are locked after project start.</p>
                    )}
                    <ProjectStatusActions
                      currentStatus={project.status}
                      projectId={project.id}
                    />
                    {project.status === "completed" && (
                      <InvoiceDraftForm projectId={project.id} />
                    )}
                  </div>
                  <div className="portal-work-items">
                    <ProjectWorkItemManager
                      freelancers={approvedFreelancers.filter((freelancer) =>
                        project.assignments.some((assignment) =>
                          assignment.freelancer.id === freelancer.id &&
                          assignment.status === "assigned",
                        ),
                      )}
                      milestones={project.milestones}
                      projectId={project.id}
                      projectStatus={project.status}
                      ungroupedTasks={project.tasks}
                    />
                  </div>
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

      <section className="portal-two-column">
        <div className="portal-panel">
          <div className="portal-panel-heading">
            <div><p className="eyebrow">Financial tracking</p><h2>Recent invoices</h2></div>
          </div>
          {recentInvoices.length === 0 ? (
            <p className="portal-empty">Invoice records will appear here when issued.</p>
          ) : (
            <div className="portal-record-list">
              {recentInvoices.map((invoice) => (
                <article className="portal-record" key={invoice.id}>
                  <div>
                    <h3>{invoice.invoiceNumber} · {formatCurrency(Number(invoice.amount), invoice.currency)}</h3>
                    <p>{invoice.client.name} · {invoice.organization.name} · {invoice.project.title}</p>
                    <p>
                      {invoice.dueAt
                        ? `Due ${invoice.dueAt.toLocaleDateString("en-GB")}`
                        : "No due date recorded"}
                      {invoice.paidAt
                        ? ` · Paid ${invoice.paidAt.toLocaleDateString("en-GB")}`
                        : ""}
                    </p>
                  </div>
                  <span className="portal-status">{invoice.status}</span>
                  {invoice.status === "draft" && (
                    <InvoiceStatusActions
                      invoiceId={invoice.id}
                      invoiceNumber={invoice.invoiceNumber}
                    />
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
        <div className="portal-panel">
          <div className="portal-panel-heading">
            <div><p className="eyebrow">Financial tracking</p><h2>Freelancer payment records</h2></div>
          </div>
          {recentFreelancerPayments.length === 0 ? (
            <p className="portal-empty">Freelancer payment records will appear here when recorded.</p>
          ) : (
            <div className="portal-record-list">
              {recentFreelancerPayments.map((payment) => (
                <article className="portal-record" key={payment.id}>
                  <div>
                    <h3>{payment.freelancer.name} · {formatCurrency(Number(payment.amount), payment.currency)}</h3>
                    <p>{payment.project.title}</p>
                    <p>
                      {payment.periodStart && payment.periodEnd
                        ? `${payment.periodStart.toLocaleDateString("en-GB")} – ${payment.periodEnd.toLocaleDateString("en-GB")}`
                        : payment.paidAt
                          ? `Paid ${payment.paidAt.toLocaleDateString("en-GB")}`
                          : "Payment period not recorded"}
                    </p>
                  </div>
                  <span className="portal-status">{payment.status}</span>
                </article>
              ))}
            </div>
          )}
        </div>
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
