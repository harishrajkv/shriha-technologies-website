"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type MembershipRecord = {
  id: string;
  role: string;
  user: { id: string; name: string; email: string };
};

type OrganizationRecord = {
  id: string;
  name: string;
  memberships: MembershipRecord[];
};

type ClientAccount = {
  id: string;
  name: string;
  email: string;
};

type OrganizationMembershipManagerProps = {
  organizations: OrganizationRecord[];
  clients: ClientAccount[];
};

export default function OrganizationMembershipManager({
  organizations,
  clients,
}: OrganizationMembershipManagerProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function updateMembership(
    organizationId: string,
    action: "add" | "remove",
    userId: string,
    role?: "owner" | "member",
  ) {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/organizations/${encodeURIComponent(organizationId)}/members`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action, userId, ...(role ? { role } : {}) }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? (response.ok ? "Membership updated." : "Membership could not be updated."));

      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("Membership could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function addMember(organizationId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const userId = data.get("userId");
    const role = data.get("role");
    if (
      typeof userId !== "string" ||
      (role !== "owner" && role !== "member")
    ) {
      setMessage("Choose a verified client account and membership role.");
      return;
    }

    void updateMembership(organizationId, "add", userId, role);
  }

  if (organizations.length === 0) {
    return <p className="portal-empty">Client organizations will appear here after registration.</p>;
  }

  return (
    <div className="portal-record-list">
      {organizations.map((organization) => {
        const existingIds = new Set(organization.memberships.map(({ user }) => user.id));
        const availableClients = clients.filter((client) => !existingIds.has(client.id));

        return (
          <article className="portal-record portal-admin-record" key={organization.id}>
            <div>
              <h3>{organization.name}</h3>
              {organization.memberships.length === 0 ? (
                <p>No members</p>
              ) : (
                <ul>
                  {organization.memberships.map((membership) => (
                    <li key={membership.id}>
                      {membership.user.name} ({membership.user.email}) — {membership.role}
                      {" "}
                      <button
                        className="portal-inline-action"
                        disabled={busy}
                        onClick={() => void updateMembership(
                          organization.id,
                          "remove",
                          membership.user.id,
                        )}
                        type="button"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {availableClients.length > 0 ? (
              <form className="project-assignment-form" onSubmit={(event) => addMember(organization.id, event)}>
                <label>
                  Verified client account
                  <select name="userId" required>
                    {availableClients.map((client) => (
                      <option key={client.id} value={client.id}>
                        {client.name} ({client.email})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Membership role
                  <select name="role" required>
                    <option value="member">Member</option>
                    <option value="owner">Owner</option>
                  </select>
                </label>
                <button className="approval-button approval-button-approve" disabled={busy} type="submit">
                  Add member
                </button>
              </form>
            ) : (
              <p className="portal-field-hint">No additional verified client accounts are available.</p>
            )}
          </article>
        );
      })}
      <p aria-live="polite" className="portal-form-message" role="status">{message}</p>
    </div>
  );
}
