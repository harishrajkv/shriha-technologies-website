"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { getAllowedProjectStatusTransitions } from "@/lib/project-workflow";

type ProjectStatusActionsProps = {
  projectId: string;
  currentStatus: string;
};

export default function ProjectStatusActions({
  projectId,
  currentStatus,
}: ProjectStatusActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const statuses = getAllowedProjectStatusTransitions(currentStatus);

  async function updateStatus(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const status = new FormData(event.currentTarget).get("status");
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/projects/${encodeURIComponent(projectId)}/status`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? (response.ok ? "Project status updated." : "Project status could not be updated."));

      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("Project status could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (statuses.length === 0) {
    return <p className="portal-field-hint">This project has reached its final status.</p>;
  }

  return (
    <form className="project-assignment-form" onSubmit={updateStatus}>
      <label>
        Move project to
        <select name="status" required>
          {statuses.map((status) => (
            <option key={status} value={status}>{status.replaceAll("_", " ")}</option>
          ))}
        </select>
      </label>
      <button className="approval-button approval-button-approve" disabled={busy} type="submit">
        {busy ? "Updating…" : "Update status"}
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </form>
  );
}
