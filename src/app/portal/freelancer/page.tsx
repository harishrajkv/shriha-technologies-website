import type { Metadata } from "next";
import FreelancerDeliverableForm from "@/components/freelancer-deliverable-form";
import FreelancerProjectInvitationActions from "@/components/freelancer-project-invitation-actions";
import FreelancerTaskActions from "@/components/freelancer-task-actions";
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
    invitationCount,
    deliverableCount,
    paymentCount,
    assignments,
    taskAssignments,
    deliverables,
    payments,
  ] = await Promise.all([
    prisma.projectAssignment.count({
      where: { freelancerId: user.id, status: "assigned" },
    }),
    prisma.projectAssignment.count({
      where: { freelancerId: user.id, status: "invited" },
    }),
    prisma.deliverable.count({
      where: { submittedById: user.id, status: { not: "superseded" } },
    }),
    prisma.freelancerPayment.count({ where: { freelancerId: user.id } }),
    prisma.projectAssignment.findMany({
      where: { freelancerId: user.id },
      include: {
        project: { select: { id: true, title: true, description: true, status: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.taskAssignment.findMany({
      where: {
        freelancerId: user.id,
        task: {
          project: {
            assignments: { some: { freelancerId: user.id, status: "assigned" } },
          },
        },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            status: true,
            dueAt: true,
            milestone: { select: { name: true } },
            project: { select: { title: true, status: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.deliverable.findMany({
      where: { submittedById: user.id, status: { not: "superseded" } },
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
      <div className="portal-stat-grid">
        <article className="portal-stat-card"><span>ASSIGNMENTS</span><strong>{assignmentCount}</strong></article>
        <article className="portal-stat-card"><span>PENDING INVITATIONS</span><strong>{invitationCount}</strong></article>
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
                <div>
                  <h3>{assignment.project.title}</h3>
                  <p>{assignment.project.description || "Project brief is being prepared."}</p>
                  <p>Project status: {assignment.project.status.replaceAll("_", " ")}</p>
                </div>
                <span className="portal-status">{assignment.status.replaceAll("_", " ")}</span>
                {assignment.status === "invited" && (
                  <FreelancerProjectInvitationActions
                    assignmentId={assignment.id}
                    projectStatus={assignment.project.status}
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Task assignments</p><h2>Your project tasks</h2></div></div>
        {taskAssignments.length === 0 ? (
          <p className="portal-empty">Task assignments will appear here when an administrator assigns work.</p>
        ) : (
          <div className="portal-record-list">
            {taskAssignments.map((assignment) => (
              <article className="portal-record" key={assignment.id}>
                <div>
                  <h3>{assignment.task.title}</h3>
                  <p>
                    {assignment.task.project.title}
                    {assignment.task.milestone ? ` · ${assignment.task.milestone.name}` : ""}
                    {assignment.task.dueAt ? ` · Due ${assignment.task.dueAt.toLocaleDateString("en-GB")}` : ""}
                  </p>
                </div>
                <span className="portal-status">{assignment.status.replaceAll("_", " ")}</span>
                <FreelancerTaskActions
                  projectStatus={assignment.task.project.status}
                  status={assignment.status}
                  taskId={assignment.task.id}
                />
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="portal-panel">
        <div className="portal-panel-heading"><div><p className="eyebrow">Work delivery</p><h2>Submit a work summary</h2></div></div>
        <FreelancerDeliverableForm
          assignments={assignments
            .filter((assignment) =>
              assignment.status === "assigned" &&
              assignment.project.status === "in_progress",
            )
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
