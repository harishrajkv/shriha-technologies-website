export type OrganizationMemberRole = "owner" | "member";

export function organizationMembershipFilter(userId: string) {
  return { memberships: { some: { userId } } };
}

export function mayJoinOrganization(userRole: string, emailVerified: boolean) {
  return userRole === "client" && emailVerified;
}

export function mayRemoveOrganizationMember(memberRole: string, ownerCount: number) {
  return memberRole !== "owner" || ownerCount > 1;
}
