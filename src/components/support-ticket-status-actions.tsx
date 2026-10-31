"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { SupportTicketStatus } from "@/lib/support-ticket-workflow";

type SupportTicketStatusActionsProps = {
  ticketId: string;
  nextStatuses: readonly SupportTicketStatus[];
};

export default function SupportTicketStatusActions({
  ticketId,
  nextStatuses,
}: SupportTicketStatusActionsProps) {
  const router = useRouter();
  const [status, setStatus] = useState<SupportTicketStatus | "">("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function updateStatus() {
    if (!status) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/support-tickets/${encodeURIComponent(ticketId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The ticket status could not be updated.");
      if (response.ok) {
        setStatus("");
        router.refresh();
      }
    } catch {
      setMessage("The ticket status could not be updated. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="support-ticket-status-actions">
      {nextStatuses.length > 0 && (
        <>
          <label>
            Change status
            <select
              onChange={(event) => {
                const selected = nextStatuses.find(
                  (nextStatus) => nextStatus === event.currentTarget.value,
                );
                setStatus(selected ?? "");
              }}
              value={status}
            >
              <option value="">Choose status</option>
              {nextStatuses.map((nextStatus) => (
                <option key={nextStatus} value={nextStatus}>{nextStatus.replaceAll("_", " ")}</option>
              ))}
            </select>
          </label>
          <button className="button button-secondary" disabled={busy || !status} onClick={() => void updateStatus()} type="button">
            {busy ? "Saving…" : "Update status"}
          </button>
        </>
      )}
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </div>
  );
}
