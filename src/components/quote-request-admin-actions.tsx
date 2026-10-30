"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type QuoteRequestAdminActionsProps = {
  quoteRequestId: string;
  nextStatuses: readonly string[];
};

const statusLabels: Record<string, string> = {
  in_review: "Move to review",
  responded: "Mark responded",
  closed: "Close request",
};

export default function QuoteRequestAdminActions({
  quoteRequestId,
  nextStatuses,
}: QuoteRequestAdminActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function updateStatus(status: string) {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/quote-requests/${encodeURIComponent(quoteRequestId)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "The request status could not be updated.");
        return;
      }

      router.refresh();
    } catch {
      setMessage("The request status could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (nextStatuses.length === 0) {
    return <span className="portal-status">No further actions</span>;
  }

  return (
    <div className="quote-request-actions">
      {nextStatuses.map((status) => (
        <button
          className="approval-button"
          disabled={busy}
          key={status}
          onClick={() => updateStatus(status)}
          type="button"
        >
          {busy ? "Saving…" : statusLabels[status] ?? status}
        </button>
      ))}
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
