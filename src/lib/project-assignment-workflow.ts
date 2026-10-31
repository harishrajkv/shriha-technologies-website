export type ProjectAssignmentStatus = "invited" | "assigned" | "declined";

export function getProjectAssignmentResponseStatus(
  currentStatus: string,
  projectStatus: string,
  action: "accept" | "decline",
): ProjectAssignmentStatus | null {
  if (currentStatus !== "invited") {
    return null;
  }

  if (action === "accept") {
    return projectStatus === "planning" ? "assigned" : null;
  }

  return "declined";
}

export function canInviteProjectFreelancer(
  projectStatus: string,
  currentAssignmentStatus: string | null,
) {
  if (projectStatus !== "planning") {
    return false;
  }
  return currentAssignmentStatus === null || currentAssignmentStatus === "declined";
}

export function hasAcceptedProjectAssignments(
  requestedFreelancerIds: string[],
  acceptedFreelancerIds: string[],
) {
  if (
    requestedFreelancerIds.length === 0 ||
    new Set(requestedFreelancerIds).size !== requestedFreelancerIds.length
  ) {
    return false;
  }
  const accepted = new Set(acceptedFreelancerIds);
  return accepted.size === requestedFreelancerIds.length &&
    requestedFreelancerIds.every((freelancerId) => accepted.has(freelancerId));
}
