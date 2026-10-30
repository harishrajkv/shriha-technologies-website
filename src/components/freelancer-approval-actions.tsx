"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type FreelancerApprovalActionsProps = {
  userId: string;
};

export default function FreelancerApprovalActions({
  userId,
}: FreelancerApprovalActionsProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(decision: "approve" | "reject") {
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/approval`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "The approval decision could not be saved.");
        return;
      }

      router.refresh();
    } catch {
      setMessage("The approval decision could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="approval-actions">
      <button className="approval-button approval-button-approve" disabled={busy} onClick={() => decide("approve")} type="button">
        Approve
      </button>
      <button className="approval-button" disabled={busy} onClick={() => decide("reject")} type="button">
        Reject
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
