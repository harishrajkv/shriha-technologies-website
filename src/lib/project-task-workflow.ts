export const taskAssignmentStatuses = [
  "assigned",
  "in_progress",
  "submitted",
  "changes_requested",
  "completed",
] as const;

export type TaskAssignmentStatus = (typeof taskAssignmentStatuses)[number];

export function getFreelancerTaskStatus(
  currentStatus: string,
  action: "start" | "submit",
): TaskAssignmentStatus | null {
  if (action === "start" && (currentStatus === "assigned" || currentStatus === "changes_requested")) {
    return "in_progress";
  }
  if (action === "submit" && currentStatus === "in_progress") {
    return "submitted";
  }
  return null;
}

export function getAdminTaskReviewStatus(
  currentStatus: string,
  decision: "approve" | "request_changes",
): TaskAssignmentStatus | null {
  if (currentStatus !== "submitted") {
    return null;
  }
  return decision === "approve" ? "completed" : "changes_requested";
}

export function getProjectTaskStatus(assignmentStatuses: string[]) {
  if (assignmentStatuses.length === 0) {
    return "pending";
  }
  if (assignmentStatuses.every((status) => status === "completed")) {
    return "completed";
  }
  if (assignmentStatuses.every((status) => status === "submitted" || status === "completed")) {
    return "submitted";
  }
  if (assignmentStatuses.every((status) => status === "assigned")) {
    return "pending";
  }
  return "in_progress";
}

export function getProjectMilestoneStatus(taskStatuses: string[]) {
  if (taskStatuses.length === 0 || taskStatuses.every((status) => status === "pending")) {
    return "pending";
  }
  return taskStatuses.every((status) => status === "completed") ? "completed" : "in_progress";
}
