export type AuthSessionAuditAction = "created" | "deleted";

export function buildAuthSessionAuditData(
  action: AuthSessionAuditAction,
  session: { id: string; userId: string },
) {
  return {
    actorId: session.userId,
    action: `auth.session.${action}`,
    entityType: "session",
    entityId: session.id,
  };
}
