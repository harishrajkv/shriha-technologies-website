import type { PortalRole } from "@/lib/portal-access";

export function canBootstrapAdmin(existingAdminCount: number, allowlistedEmailCount: number) {
  return existingAdminCount < Math.min(allowlistedEmailCount, 2);
}

export function mayAccessAdminPortal(
  userRole: string,
  twoFactorEnabled: boolean | null | undefined,
) {
  return userRole === "admin" && twoFactorEnabled === true;
}

export function mayAccessPortal(
  userRole: string,
  approvalStatus: string,
  emailVerified: boolean,
  requestedRole: PortalRole,
) {
  if (!emailVerified || userRole !== requestedRole) {
    return false;
  }

  return userRole !== "freelancer" || approvalStatus === "approved";
}

export function maySubmitDeliverable(
  userRole: string,
  approvalStatus: string,
  emailVerified: boolean,
  assignmentStatus: string,
) {
  return (
    mayAccessPortal(userRole, approvalStatus, emailVerified, "freelancer") &&
    assignmentStatus === "assigned"
  );
}

export function mayReceiveAssignment(
  userRole: string,
  approvalStatus: string,
  emailVerified: boolean,
) {
  return userRole === "freelancer" && approvalStatus === "approved" && emailVerified;
}

export function getDeliverableDecisionStatus(
  currentStatus: string,
  decision: "approve" | "request_changes",
) {
  if (currentStatus !== "submitted") {
    return null;
  }

  return decision === "approve" ? "approved" : "changes_requested";
}

export const openQuoteRequestStatuses = ["submitted", "in_review", "responded"] as const;

const quoteRequestTransitions = new Map<string, readonly string[]>([
  ["submitted", ["in_review", "closed"]],
  ["in_review", ["responded", "closed"]],
  ["responded", ["closed"]],
  ["closed", []],
]);

export function getAllowedQuoteRequestTransitions(status: string) {
  return quoteRequestTransitions.get(status) ?? [];
}

export function canTransitionQuoteRequest(currentStatus: string, nextStatus: string) {
  return getAllowedQuoteRequestTransitions(currentStatus).includes(nextStatus);
}
