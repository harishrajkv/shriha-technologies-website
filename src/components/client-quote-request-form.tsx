"use client";

import { FormEvent, useState } from "react";

type ClientQuoteRequestFormProps = {
  organizations: { id: string; name: string }[];
};

export default function ClientQuoteRequestForm({ organizations }: ClientQuoteRequestFormProps) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/portal/quote-requests", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: data.get("title"),
          description: data.get("description"),
          organizationId: data.get("organizationId"),
        }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "Your request could not be saved.");
        return;
      }

      form.reset();
      setMessage("Your quotation request was saved.");
      window.location.reload();
    } catch {
      setMessage("Your request could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="portal-request-form" onSubmit={submitRequest}>
      {organizations.length === 1 ? (
        <input name="organizationId" type="hidden" value={organizations[0].id} />
      ) : (
        <label>
          Organization
          <select name="organizationId" required>
            {organizations.map((organization) => (
              <option key={organization.id} value={organization.id}>{organization.name}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        What would you like a quote for?
        <input maxLength={160} minLength={3} name="title" required />
      </label>
      <label>
        Project details
        <textarea maxLength={5000} minLength={10} name="description" required />
      </label>
      <button className="button button-primary" disabled={busy} type="submit">
        {busy ? "Submitting…" : "Request a quote"} {!busy && <span aria-hidden="true">↗</span>}
      </button>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </form>
  );
}
