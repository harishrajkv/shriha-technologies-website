"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

function toIsoDate(value: FormDataEntryValue | null) {
  return typeof value === "string" && value
    ? new Date(`${value}T23:59:59.999Z`).toISOString()
    : "";
}

export default function QuotationAdminForm({
  quoteRequestId,
}: {
  quoteRequestId: string;
}) {
  const router = useRouter();
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const key = idempotencyKey || crypto.randomUUID();
    setIdempotencyKey(key);
    const expiresAt = toIsoDate(fields.get("expiresAt"));
    if (!expiresAt) {
      setMessage("Choose an expiry date.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/quote-requests/${encodeURIComponent(quoteRequestId)}/quotations`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            idempotencyKey: key,
            expiresAt,
            terms: fields.get("terms"),
            lineItems: [{
              description: fields.get("description"),
              quantity: Number(fields.get("quantity")),
              unitPrice: fields.get("unitPrice"),
            }],
          }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The quotation could not be published.");
      if (response.ok) {
        form.reset();
        setIdempotencyKey("");
        router.refresh();
      }
    } catch {
      setMessage("The quotation could not be published. Retry to safely reuse this request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="quotation-form" onSubmit={submit}>
      <p className="portal-field-hint">
        Publishing makes this priced quotation visible in the client portal. No email or invoice is created.
      </p>
      <label>
        Line item
        <input name="description" maxLength={240} minLength={2} required />
      </label>
      <div className="quotation-form-row">
        <label>
          Quantity
          <input defaultValue="1" max="10000" min="1" name="quantity" required type="number" />
        </label>
        <label>
          Unit price (GBP)
          <input
            inputMode="decimal"
            name="unitPrice"
            pattern="[0-9]{1,10}(\.[0-9]{1,2})?"
            required
            type="text"
          />
        </label>
      </div>
      <label>
        Terms and scope
        <textarea maxLength={5000} minLength={10} name="terms" required rows={3} />
      </label>
      <label>
        Offer expires
        <input name="expiresAt" required type="date" />
      </label>
      <button className="approval-button approval-button-approve" disabled={busy} type="submit">
        {busy ? "Publishing…" : "Publish quotation"}
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </form>
  );
}
