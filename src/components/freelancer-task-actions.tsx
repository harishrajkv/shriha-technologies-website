"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function FreelancerTaskActions({
  taskId,
  status,
  projectStatus,
}: {
  taskId: string;
  status: string;
  projectStatus: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const action = status === "in_progress" ? "submit" : "start";
  const available = projectStatus === "in_progress" &&
    (status === "assigned" || status === "changes_requested" || status === "in_progress");

  async function update() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/portal/freelancer/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "Task progress could not be saved.");
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("Task progress could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!available) {
    return null;
  }
  return (
    <div className="task-review-actions">
      <button
        className="approval-button approval-button-approve"
        disabled={busy}
        onClick={() => void update()}
        type="button"
      >
        {busy ? "Saving…" : action === "submit" ? "Submit task" : "Start task"}
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
