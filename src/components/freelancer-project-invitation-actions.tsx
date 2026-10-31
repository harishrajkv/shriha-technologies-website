"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function FreelancerProjectInvitationActions({
  assignmentId,
  projectStatus,
}: {
  assignmentId: string;
  projectStatus: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function respond(action: "accept" | "decline") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/portal/freelancer/assignments/${encodeURIComponent(assignmentId)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ action }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "Your invitation response could not be saved.");
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("Your invitation response could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="task-review-actions" aria-label="Project invitation response">
      {projectStatus === "planning" ? (
        <button
          className="approval-button approval-button-approve"
          disabled={busy}
          onClick={() => void respond("accept")}
          type="button"
        >
          {busy ? "Saving…" : "Accept invitation"}
        </button>
      ) : (
        <span className="portal-field-hint">
          This invitation can no longer be accepted because the project has started.
        </span>
      )}
      <button
        className="approval-button approval-button-reject"
        disabled={busy}
        onClick={() => void respond("decline")}
        type="button"
      >
        Decline
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
