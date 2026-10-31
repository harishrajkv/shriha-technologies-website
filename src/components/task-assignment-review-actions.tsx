"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function TaskAssignmentReviewActions({
  assignmentId,
}: {
  assignmentId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function review(decision: "approve" | "request_changes") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/task-assignments/${encodeURIComponent(assignmentId)}/review`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "Task review could not be saved.");
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("Task review could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="task-review-actions">
      <button
        className="approval-button approval-button-approve"
        disabled={busy}
        onClick={() => void review("approve")}
        type="button"
      >
        Approve task
      </button>
      <button
        className="approval-button approval-button-reject"
        disabled={busy}
        onClick={() => void review("request_changes")}
        type="button"
      >
        Request changes
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
