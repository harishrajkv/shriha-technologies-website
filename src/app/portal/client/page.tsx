import type { Metadata } from "next";
import ClientDeliverableReviewActions from "@/components/client-deliverable-review-actions";
import ClientQuotationCard from "@/components/client-quotation-card";
import ClientQuoteRequestForm from "@/components/client-quote-request-form";
import SupportTicketConversation from "@/components/support-ticket-conversation";
import SupportTicketForm from "@/components/support-ticket-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import { requirePortalRole } from "@/lib/portal-access";
import { organizationMembershipFilter } from "@/lib/organization-policy";
import { getClientSupportReplyStatus } from "@/lib/support-ticket-workflow";
import { clientVisibleInvoiceStatuses } from "@/lib/invoice-workflow";
import { prisma } from "@/lib/prisma";
import { getPortalSetupIssue } from "@/lib/portal-config";

export const metadata: Metadata = {
  title: "Client Workspace",
  robots: { index: false, follow: false },
};

export const instant = false;

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(amount);
}

export default async function ClientPortalPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const { user } = await requirePortalRole(["client"]);
  const memberships = await prisma.organizationMember.findMany({
    where: { userId: user.id },
    select: { organization: { select: { id: true, name: true } } },
    orderBy: { createdAt: "asc" },
  });
  const organizationFilter = organizationMembershipFilter(user.id);
  const [
    projectCount,
    quoteRequestCount,
    deliverableCount,
    invoiceCount,
    projects,
    quoteRequests,
    deliverables,
    invoices,
    supportTickets,
  ] = await Promise.all([
    prisma.project.count({ where: { organization: organizationFilter } }),
    prisma.quoteRequest.count({ where: { organization: organizationFilter } }),
    prisma.deliverable.count({
      where: {
        status: { not: "superseded" },
        project: { organization: organizationFilter },
      },
    }),
    prisma.invoice.count({
      where: {
        organization: organizationFilter,
        status: { in: [...clientVisibleInvoiceStatuses] },
      },
    }),
    prisma.project.findMany({
      where: { organization: organizationFilter },
      orderBy: { updatedAt: "desc" },
      take: 10,
      include: {
        milestones: {
          orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          take: 20,
          include: { tasks: { select: { id: true, status: true }, take: 50 } },
        },
        tasks: {
          where: { milestoneId: null },
          select: { id: true, status: true },
          take: 50,
        },
      },
    }),
    prisma.quoteRequest.findMany({
      where: { organization: organizationFilter },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        quotations: {
          orderBy: { revision: "desc" },
          take: 5,
          include: { lineItems: { orderBy: { position: "asc" } } },
        },
      },
    }),
    prisma.deliverable.findMany({
      where: {
        status: { not: "superseded" },
        project: { organization: organizationFilter },
      },
      orderBy: { submittedAt: "desc" },
      take: 10,
      include: { project: { select: { title: true, status: true } } },
    }),
    prisma.invoice.findMany({
      where: {
        organization: organizationFilter,
        status: { in: [...clientVisibleInvoiceStatuses] },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.supportTicket.findMany({
      where: { organization: organizationFilter },
      orderBy: { updatedAt: "desc" },
      take: 20,
      include: {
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
    <PortalShell name={user.name} role="client">
      <div className="portal-page-heading">
        <p className="eyebrow">Client workspace / Overview</p>
        <h1>Welcome, {user.name.split(" ")[0]}.</h1>
        <p>Your project information and quotation requests, in one place.</p>
      </div>
      <div className="portal-stat-grid">
        <article className="portal-stat-card"><span>PROJECTS</span><strong>{projectCount}</strong></article>
        <article className="portal-stat-card"><span>QUOTE REQUESTS</span><strong>{quoteRequestCount}</strong></article>
        <article className="portal-stat-card"><span>DELIVERABLES</span><strong>{deliverableCount}</strong></article>
        <article className="portal-stat-card"><span>INVOICES</span><strong>{invoiceCount}</strong></article>
      </div>

      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Projects</p><h2>Your projects</h2></div></div>
        {projects.length === 0 ? (
          <p className="portal-empty">Projects will appear here once they are assigned to your account.</p>
        ) : (
          <div className="portal-record-list">
            {projects.map((project) => (
              <article className="portal-record" key={project.id}>
                <div>
                  <h3>{project.title}</h3>
                  <p>{project.description || "Project details are being prepared."}</p>
                  <p>Updated {project.updatedAt.toLocaleDateString("en-GB")}</p>
                  {(project.milestones.length > 0 || project.tasks.length > 0) && (
                    <ul className="project-progress-list">
                      {project.milestones.map((milestone) => (
                        <li key={milestone.id}>
                          <span>{milestone.name}</span>
                          <span>
                            {milestone.tasks.filter((task) => task.status === "completed").length}
                            /{milestone.tasks.length} tasks · {milestone.status.replaceAll("_", " ")}
                          </span>
                        </li>
                      ))}
                      {project.tasks.length > 0 && (
                        <li>
                          <span>Other tasks</span>
                          <span>
                            {project.tasks.filter((task) => task.status === "completed").length}
                            /{project.tasks.length} complete
                          </span>
                        </li>
                      )}
                    </ul>
                  )}
                </div>
                <span className="portal-status">{project.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Quotation requests</p><h2>Request a quote</h2></div></div>
        {memberships.length > 0 ? (
          <ClientQuoteRequestForm organizations={memberships.map(({ organization }) => organization)} />
        ) : (
          <p className="portal-empty">An administrator must assign your account to an organization before you can request a quotation.</p>
        )}
        {quoteRequests.length > 0 && (
          <div className="portal-record-list portal-spaced-list">
            {quoteRequests.map((quote) => (
              <article className="portal-record" key={quote.id}>
                <div className="client-quote-record">
                  <h3>{quote.title}</h3>
                  <p>Submitted {quote.createdAt.toLocaleDateString("en-GB")}</p>
                  {quote.quotations.map((quotation) => (
                    <ClientQuotationCard
                      key={quotation.id}
                      quotation={{
                        id: quotation.id,
                        revision: quotation.revision,
                        status: quotation.status,
                        currency: quotation.currency,
                        totalAmount: Number(quotation.totalAmount),
                        terms: quotation.terms,
                        expiresAt: quotation.expiresAt.toISOString(),
                        lineItems: quotation.lineItems.map((item) => ({
                          id: item.id,
                          description: item.description,
                          quantity: item.quantity,
                          unitPrice: item.unitPrice.toString(),
                          lineTotal: item.lineTotal.toString(),
                        })),
                      }}
                    />
                  ))}
                </div>
                <span className="portal-status">{quote.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="portal-panel">
        <div className="portal-panel-heading">
          <div><p className="eyebrow">Support</p><h2>Support tickets</h2></div>
        </div>
        <p className="portal-field-hint">
          Ticket messages are visible to members of your organization. Replies do not send email notifications.
        </p>
        {memberships.length > 0 ? (
          <SupportTicketForm organizations={memberships.map(({ organization }) => organization)} />
        ) : (
          <p className="portal-empty">An administrator must assign your account to an organization before you can open a ticket.</p>
        )}
        {supportTickets.length === 0 ? (
          <p className="portal-empty portal-spaced-list">No support tickets have been opened.</p>
        ) : (
          <div className="portal-record-list portal-spaced-list">
            {supportTickets.map((ticket) => (
              <article className="portal-record" key={ticket.id}>
                <div>
                  <h3>{ticket.title}</h3>
                  <p>{ticket.category.replaceAll("_", " ")} · Opened by {ticket.createdBy.name}</p>
                  <SupportTicketConversation
                    allowReply={getClientSupportReplyStatus(ticket.status) !== null}
                    messages={ticket.messages.map((message) => ({
                      id: message.id,
                      body: message.body,
                      createdAt: message.createdAt.toISOString(),
                      authorName: message.author.name,
                      authorRole: message.author.role,
                    }))}
                    replyUrl={`/api/portal/client/support-tickets/${encodeURIComponent(ticket.id)}/messages`}
                  />
                </div>
                <span className="portal-status">{ticket.status.replaceAll("_", " ")}</span>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="portal-two-column">
        <section className="portal-panel">
          <div className="portal-panel-heading"><div><p className="eyebrow">Deliverables</p><h2>Review progress</h2></div></div>
          {deliverables.length === 0 ? (
            <p className="portal-empty">Submitted deliverables will appear here for review.</p>
          ) : (
            <div className="portal-record-list">
              {deliverables.map((item) => (
                <article className="portal-record" key={item.id}>
                  <div><h3>{item.name}</h3><p>{item.project.title}{item.description ? ` · ${item.description}` : ""}</p></div>
                  <span className="portal-status">{item.status}</span>
                  {item.status === "submitted" && item.project.status === "review" && (
                    <ClientDeliverableReviewActions deliverableId={item.id} />
                  )}
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="portal-panel">
          <div className="portal-panel-heading"><div><p className="eyebrow">Billing</p><h2>Invoices</h2></div></div>
          {invoices.length === 0 ? (
            <p className="portal-empty">Invoices issued to your account will appear here.</p>
          ) : (
            <div className="portal-record-list">
              {invoices.map((invoice) => (
                <article className="portal-record" key={invoice.id}>
                  <div>
                    <h3>{invoice.invoiceNumber}</h3>
                    <p>{formatCurrency(Number(invoice.amount), invoice.currency)}</p>
                    <p>
                      {invoice.issuedAt
                        ? `Issued ${invoice.issuedAt.toLocaleDateString("en-GB")}`
                        : "Issue date not recorded"}
                      {invoice.dueAt
                        ? ` · Due ${invoice.dueAt.toLocaleDateString("en-GB")}`
                        : ""}
                    </p>
                  </div>
                  <span className="portal-status">{invoice.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
