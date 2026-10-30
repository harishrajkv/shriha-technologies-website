"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ClientDeliverableReviewActionsProps = {
  deliverableId: string;
};

export default function ClientDeliverableReviewActions({
  deliverableId,
}: ClientDeliverableReviewActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function decide(decision: "approve" | "request_changes") {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/portal/client/deliverables/${encodeURIComponent(deliverableId)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "The review decision could not be saved.");
        return;
      }

      setMessage(result.message ?? "Review decision saved.");
      router.refresh();
    } catch {
      setMessage("The review decision could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="deliverable-review">
      <div className="approval-actions">
        <button
          className="approval-button approval-button-approve"
          disabled={busy}
          onClick={() => decide("approve")}
          type="button"
        >
          Approve
        </button>
        <button
          className="approval-button"
          disabled={busy}
          onClick={() => decide("request_changes")}
          type="button"
        >
          Request changes
        </button>
      </div>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
