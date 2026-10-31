export const supportTicketStatuses = ["open", "in_progress", "resolved", "closed"] as const;
export type SupportTicketStatus = (typeof supportTicketStatuses)[number];

export const supportTicketCategories = ["general", "project", "billing", "account"] as const;

const ticketTransitions = new Map<SupportTicketStatus, readonly SupportTicketStatus[]>([
  ["open", ["in_progress", "closed"]],
  ["in_progress", ["open", "resolved", "closed"]],
  ["resolved", ["open", "in_progress", "closed"]],
  ["closed", ["open"]],
]);

export function getAllowedSupportTicketTransitions(status: string) {
  return ticketTransitions.get(status as SupportTicketStatus) ?? [];
}

export function canTransitionSupportTicket(currentStatus: string, nextStatus: string) {
  return getAllowedSupportTicketTransitions(currentStatus).includes(nextStatus as SupportTicketStatus);
}

export function getClientSupportReplyStatus(status: string): SupportTicketStatus | null {
  if (status === "open" || status === "in_progress") {
    return status;
  }
  return status === "resolved" ? "open" : null;
}

export function getAdminSupportReplyStatus(status: string): SupportTicketStatus | null {
  if (status === "open" || status === "resolved") {
    return "in_progress";
  }
  return status === "in_progress" ? status : null;
}
