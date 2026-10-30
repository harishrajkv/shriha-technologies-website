import type { Metadata } from "next";
import FreelancerDeliverableForm from "@/components/freelancer-deliverable-form";
import PortalSetupNotice from "@/components/portal-setup-notice";
import PortalShell from "@/components/portal-shell";
import { requirePortalRole } from "@/lib/portal-access";
import { getPortalSetupIssue } from "@/lib/portal-config";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Freelancer Workspace",
  robots: { index: false, follow: false },
};

export const instant = false;

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(amount);
}

export default async function FreelancerPortalPage() {
  const setupIssue = getPortalSetupIssue();
  if (setupIssue) {
    return <main className="portal-main"><div className="section-wrap"><PortalSetupNotice message={setupIssue} /></div></main>;
  }

  const { user } = await requirePortalRole(["freelancer"]);
  const [
    assignmentCount,
    deliverableCount,
    paymentCount,
    assignments,
    deliverables,
    payments,
  ] = await Promise.all([
    prisma.projectAssignment.count({ where: { freelancerId: user.id } }),
    prisma.deliverable.count({ where: { submittedById: user.id } }),
    prisma.freelancerPayment.count({ where: { freelancerId: user.id } }),
    prisma.projectAssignment.findMany({
      where: { freelancerId: user.id },
      include: { project: { select: { id: true, title: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.deliverable.findMany({
      where: { submittedById: user.id },
      include: { project: { select: { title: true } } },
      orderBy: { submittedAt: "desc" },
      take: 10,
    }),
    prisma.freelancerPayment.findMany({
      where: { freelancerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <PortalShell name={user.name} role="freelancer">
      <div className="portal-page-heading">
        <p className="eyebrow">Freelancer workspace / Overview</p>
        <h1>Welcome, {user.name.split(" ")[0]}.</h1>
        <p>Assignments, submitted work and payment records linked to your account.</p>
      </div>
      <div className="portal-stat-grid portal-stat-grid-three">
        <article className="portal-stat-card"><span>ASSIGNMENTS</span><strong>{assignmentCount}</strong></article>
        <article className="portal-stat-card"><span>SUBMISSIONS</span><strong>{deliverableCount}</strong></article>
        <article className="portal-stat-card"><span>PAYMENT RECORDS</span><strong>{paymentCount}</strong></article>
      </div>

      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Assigned work</p><h2>Your projects</h2></div></div>
        {assignments.length === 0 ? (
          <p className="portal-empty">Project assignments will appear here when an administrator assigns work to your account.</p>
        ) : (
          <div className="portal-record-list">
            {assignments.map((assignment) => (
              <article className="portal-record" key={assignment.id}>
                <div><h3>{assignment.project.title}</h3><p>Project status: {assignment.project.status}</p></div>
                <span className="portal-status">{assignment.status}</span>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Work delivery</p><h2>Submit a work summary</h2></div></div>
        <FreelancerDeliverableForm
          assignments={assignments
            .filter((assignment) => assignment.status === "assigned")
            .map((assignment) => ({
              projectId: assignment.project.id,
              projectTitle: assignment.project.title,
            }))}
        />
      </section>
      <div className="portal-two-column">
        <section className="portal-panel">
          <div className="portal-panel-heading"><div><p className="eyebrow">Work submitted</p><h2>Deliverables</h2></div></div>
          {deliverables.length === 0 ? (
            <p className="portal-empty">Your submissions will appear here.</p>
          ) : (
            <div className="portal-record-list">
              {deliverables.map((item) => (
                <article className="portal-record" key={item.id}>
                  <div><h3>{item.name}</h3><p>{item.project.title} · {item.description}</p></div>
                  <span className="portal-status">{item.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
        <section className="portal-panel">
          <div className="portal-panel-heading"><div><p className="eyebrow">Payments</p><h2>Payment records</h2></div></div>
          {payments.length === 0 ? (
            <p className="portal-empty">Payment records for your assignments will appear here.</p>
          ) : (
            <div className="portal-record-list">
              {payments.map((payment) => (
                <article className="portal-record" key={payment.id}>
                  <div><h3>{formatCurrency(Number(payment.amount), payment.currency)}</h3><p>{payment.paidAt ? `Paid ${payment.paidAt.toLocaleDateString("en-GB")}` : "Payment date not recorded"}</p></div>
                  <span className="portal-status">{payment.status}</span>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </PortalShell>
  );
}
