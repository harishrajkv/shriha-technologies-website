export const projectLifecycleStatuses = [
  "planning",
  "in_progress",
  "review",
  "completed",
] as const;

export type ProjectLifecycleStatus = (typeof projectLifecycleStatuses)[number];

type ProjectAssignmentState = {
  status: string;
};

type ProjectDeliverableState = {
  id: string;
  name: string;
  submittedById: string;
  status: string;
  submittedAt: Date;
};

type ProjectTaskState = {
  status: string;
};

const projectTransitions: Record<ProjectLifecycleStatus, readonly ProjectLifecycleStatus[]> = {
  planning: ["in_progress"],
  in_progress: ["review"],
  review: ["in_progress", "completed"],
  completed: [],
};

export function getAllowedProjectStatusTransitions(status: string) {
  return Object.prototype.hasOwnProperty.call(projectTransitions, status)
    ? projectTransitions[status as ProjectLifecycleStatus]
    : [];
}

function getLatestDeliverableStatuses(deliverables: ProjectDeliverableState[]) {
  const latest = new Map<string, ProjectDeliverableState>();

  for (const deliverable of deliverables) {
    if (deliverable.status === "superseded") {
      continue;
    }

    const key = `${deliverable.submittedById}\u0000${deliverable.name}`;
    const current = latest.get(key);
    if (
      !current ||
      deliverable.submittedAt.getTime() > current.submittedAt.getTime() ||
      (
        deliverable.submittedAt.getTime() === current.submittedAt.getTime() &&
        deliverable.id.localeCompare(current.id) > 0
      )
    ) {
      latest.set(key, deliverable);
    }
  }

  return [...latest.values()].map(({ status }) => status);
}

export function getProjectStatusTransitionBlocker(
  currentStatus: string,
  nextStatus: ProjectLifecycleStatus,
  assignments: ProjectAssignmentState[],
  deliverables: ProjectDeliverableState[],
  tasks: ProjectTaskState[] = [],
) {
  if (!getAllowedProjectStatusTransitions(currentStatus).includes(nextStatus)) {
    return "This project status transition is not allowed.";
  }

  const latestStatuses = getLatestDeliverableStatuses(deliverables);

  if (nextStatus === "in_progress" && currentStatus === "planning") {
    return assignments.some(({ status }) => status === "assigned")
      ? null
      : "Assign at least one freelancer before starting the project.";
  }

  if (nextStatus === "review") {
    if (tasks.some(({ status }) => status !== "completed")) {
      return "Complete all project tasks before moving the project to client review.";
    }
    return latestStatuses.length > 0 &&
      latestStatuses.every((status) => status === "submitted" || status === "approved")
      ? null
      : "Current work must be submitted and requested changes resolved before client review.";
  }

  if (nextStatus === "in_progress") {
    return latestStatuses.includes("changes_requested")
      ? null
      : "A client must request changes before work can return to progress.";
  }

  if (nextStatus === "completed") {
    return latestStatuses.length > 0 && latestStatuses.every((status) => status === "approved")
      ? null
      : "All current deliverables must be approved before project closure.";
  }

  return null;
}
