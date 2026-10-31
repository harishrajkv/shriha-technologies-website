"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type InvoiceStatusActionsProps = {
  invoiceId: string;
  invoiceNumber: string;
};

export default function InvoiceStatusActions({
  invoiceId,
  invoiceNumber,
}: InvoiceStatusActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function issueInvoice() {
    if (!window.confirm(`Mark invoice ${invoiceNumber} as issued? No email will be sent.`)) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/admin/invoices/${encodeURIComponent(invoiceId)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: "issued" }),
      });
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The invoice could not be issued.");
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("The invoice could not be issued. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="invoice-status-actions">
      <button className="button button-secondary" disabled={busy} onClick={() => void issueInvoice()} type="button">
        {busy ? "Saving…" : "Mark issued"}
      </button>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </div>
  );
}
