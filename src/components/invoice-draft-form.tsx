"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type InvoiceDraftFormProps = {
  projectId: string;
};

export default function InvoiceDraftForm({ projectId }: InvoiceDraftFormProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function createDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/admin/projects/${encodeURIComponent(projectId)}/invoices`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            invoiceNumber: data.get("invoiceNumber"),
            amount: data.get("amount"),
            dueDate: data.get("dueDate") ?? "",
          }),
        },
      );
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The invoice draft could not be created.");
      if (response.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setMessage("The invoice draft could not be created. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="portal-request-form invoice-draft-form" onSubmit={createDraft}>
      <label>
        Invoice number
        <input
          autoComplete="off"
          maxLength={64}
          minLength={3}
          name="invoiceNumber"
          pattern="[A-Za-z0-9][A-Za-z0-9/_-]*"
          required
        />
      </label>
      <label>
        Amount (GBP)
        <input
          max="9999999999.99"
          min="0.01"
          name="amount"
          required
          step="0.01"
          type="number"
        />
      </label>
      <label>
        Due date (optional)
        <input name="dueDate" type="date" />
      </label>
      <button className="button button-secondary" disabled={busy} type="submit">
        {busy ? "Creating…" : "Create draft invoice"}
      </button>
      <p className="portal-field-hint">Only completed projects can be invoiced. Creating a draft sends no email.</p>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </form>
  );
}
