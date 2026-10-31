"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import TaskAssignmentReviewActions from "@/components/task-assignment-review-actions";

type FreelancerOption = { id: string; name: string; email: string };
type AssignmentRow = { id: string; status: string; freelancer: { name: string } };
type TaskRow = {
  id: string;
  title: string;
  status: string;
  dueAt: Date | null;
  assignments: AssignmentRow[];
};
type MilestoneRow = {
  id: string;
  name: string;
  status: string;
  dueAt: Date | null;
  tasks: TaskRow[];
};
type ProjectWorkItemManagerProps = {
  projectId: string;
  projectStatus: string;
  milestones: MilestoneRow[];
  ungroupedTasks: TaskRow[];
  freelancers: FreelancerOption[];
};

function toIsoDate(value: FormDataEntryValue | null) {
  return typeof value === "string" && value ? new Date(`${value}T00:00:00.000Z`).toISOString() : undefined;
}

function WorkItemForm({
  projectId,
  type,
  milestones,
  freelancers,
}: {
  projectId: string;
  type: "milestone" | "task";
  milestones: MilestoneRow[];
  freelancers: FreelancerOption[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const date = toIsoDate(fields.get("dueAt"));
    const payload = type === "milestone"
      ? {
        type,
        name: fields.get("name"),
        description: fields.get("description"),
        ...(date ? { dueAt: date } : {}),
      }
      : {
        type,
        title: fields.get("title"),
        description: fields.get("description"),
        milestoneId: fields.get("milestoneId") || undefined,
        freelancerIds: fields.get("freelancerId") ? [fields.get("freelancerId")] : [],
        ...(date ? { dueAt: date } : {}),
      };

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/projects/${encodeURIComponent(projectId)}/work-items`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The work item could not be saved.");
      if (response.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setMessage("The work item could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="project-work-item-form" onSubmit={submit}>
      <label>
        {type === "milestone" ? "Milestone name" : "Task name"}
        <input name={type === "milestone" ? "name" : "title"} maxLength={160} minLength={2} required />
      </label>
      <label>
        Description
        <textarea name="description" maxLength={5000} rows={2} />
      </label>
      {type === "task" && (
        <>
          <label>
            Milestone
            <select name="milestoneId" defaultValue="">
              <option value="">No milestone</option>
              {milestones.map((milestone) => (
                <option key={milestone.id} value={milestone.id}>{milestone.name}</option>
              ))}
            </select>
          </label>
          <label>
            Assign freelancer
          <select name="freelancerId" defaultValue="" required>
            <option value="" disabled>Choose an approved freelancer</option>
              {freelancers.map((freelancer) => (
                <option key={freelancer.id} value={freelancer.id}>
                  {freelancer.name} ({freelancer.email})
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label>
        Due date
        <input name="dueAt" type="date" />
      </label>
      <button className="approval-button approval-button-approve" disabled={busy} type="submit">
        {busy ? "Saving…" : `Add ${type}`}
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </form>
  );
}

function TaskList({ tasks }: { tasks: TaskRow[] }) {
  if (tasks.length === 0) {
    return <p className="portal-field-hint">No tasks yet.</p>;
  }
  return (
    <div className="portal-record-list">
      {tasks.map((task) => (
        <article className="portal-record" key={task.id}>
          <div>
            <h4>{task.title}</h4>
            <p>
              {task.assignments.length
                ? `Assigned: ${task.assignments.map(({ freelancer }) => freelancer.name).join(", ")}`
                : "Unassigned"}
              {task.dueAt ? ` · Due ${task.dueAt.toLocaleDateString("en-GB")}` : ""}
            </p>
            {task.assignments.filter(({ status }) => status === "submitted").map((assignment) => (
              <TaskAssignmentReviewActions
                assignmentId={assignment.id}
                key={assignment.id}
              />
            ))}
          </div>
          <span className="portal-status">{task.status.replaceAll("_", " ")}</span>
        </article>
      ))}
    </div>
  );
}

export default function ProjectWorkItemManager({
  projectId,
  projectStatus,
  milestones,
  ungroupedTasks,
  freelancers,
}: ProjectWorkItemManagerProps) {
  const editable = projectStatus === "planning" || projectStatus === "in_progress";
  return (
    <div className="project-work-item-manager">
      {editable ? (
        <div className="project-work-item-forms">
          <WorkItemForm
            freelancers={freelancers}
            milestones={milestones}
            projectId={projectId}
            type="milestone"
          />
          {freelancers.length > 0 ? (
            <WorkItemForm
              freelancers={freelancers}
              milestones={milestones}
              projectId={projectId}
              type="task"
            />
          ) : (
            <p className="portal-field-hint">
              Accept a project invitation before assigning tasks to a freelancer.
            </p>
          )}
        </div>
      ) : (
        <p className="portal-field-hint">Project work items are locked after review begins.</p>
      )}
      {milestones.map((milestone) => (
        <section className="project-milestone" key={milestone.id}>
          <div className="portal-panel-heading">
            <div>
              <h3>{milestone.name}</h3>
              <p className="portal-field-hint">
                {milestone.status.replaceAll("_", " ")}
                {milestone.dueAt ? ` · Due ${milestone.dueAt.toLocaleDateString("en-GB")}` : ""}
              </p>
            </div>
          </div>
          <TaskList tasks={milestone.tasks} />
        </section>
      ))}
      {ungroupedTasks.length > 0 && (
        <section className="project-milestone">
          <h3>Other tasks</h3>
          <TaskList tasks={ungroupedTasks} />
        </section>
      )}
    </div>
  );
}
