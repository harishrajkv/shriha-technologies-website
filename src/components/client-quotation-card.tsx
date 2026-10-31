"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type ClientQuotation = {
  id: string;
  revision: number;
  status: string;
  currency: string;
  totalAmount: number;
  terms: string;
  expiresAt: string;
  lineItems: Array<{
    id: string;
    description: string;
    quantity: number;
    unitPrice: string;
    lineTotal: string;
  }>;
};

function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(amount);
}

export default function ClientQuotationCard({ quotation }: { quotation: ClientQuotation }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [acceptanceConfirmed, setAcceptanceConfirmed] = useState(false);
  const canDecide = quotation.status === "offered";

  async function decide(decision: "accept" | "reject") {
    if (decision === "accept" && !acceptanceConfirmed) {
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/portal/client/quotations/${encodeURIComponent(quotation.id)}`,
        {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ decision }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The quotation decision could not be saved.");
      if (response.ok) {
        router.refresh();
      }
    } catch {
      setMessage("The quotation decision could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="quotation-card">
      <div className="portal-panel-heading">
        <div>
          <p className="eyebrow">Quotation revision {quotation.revision}</p>
          <h3>{formatCurrency(quotation.totalAmount, quotation.currency)}</h3>
        </div>
        <span className="portal-status">{quotation.status.replaceAll("_", " ")}</span>
      </div>
      <ul className="quotation-line-items">
        {quotation.lineItems.map((item) => (
          <li key={item.id}>
            <span>{item.description} × {item.quantity}</span>
            <span>{formatCurrency(Number(item.lineTotal), quotation.currency)}</span>
          </li>
        ))}
      </ul>
      <p className="quotation-terms">{quotation.terms}</p>
      <p className="portal-field-hint">
        Expires {new Date(quotation.expiresAt).toLocaleDateString("en-GB")}
      </p>
      {canDecide && (
        <>
          <label className="quotation-acceptance">
            <input
              checked={acceptanceConfirmed}
              onChange={(event) => setAcceptanceConfirmed(event.currentTarget.checked)}
              type="checkbox"
            />
            I confirm that I have reviewed and accept this quotation and its terms.
          </label>
          <div className="task-review-actions">
            <button
              className="approval-button approval-button-approve"
              disabled={busy || !acceptanceConfirmed}
              onClick={() => void decide("accept")}
              type="button"
            >
              Accept quotation
            </button>
            <button
              className="approval-button approval-button-reject"
              disabled={busy}
              onClick={() => void decide("reject")}
              type="button"
            >
              Decline quotation
            </button>
          </div>
        </>
      )}
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </div>
  );
}
