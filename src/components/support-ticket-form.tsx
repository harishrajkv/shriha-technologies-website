"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supportTicketCategories } from "@/lib/support-ticket-workflow";

type SupportTicketFormProps = {
  organizations: { id: string; name: string }[];
};

export default function SupportTicketForm({ organizations }: SupportTicketFormProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submitTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/portal/client/support-tickets", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          organizationId: data.get("organizationId"),
          title: data.get("title"),
          category: data.get("category"),
          message: data.get("message"),
        }),
      });
      const result = (await response.json()) as { message?: string };
      setMessage(result.message ?? "The support ticket could not be saved.");
      if (response.ok) {
        form.reset();
        router.refresh();
      }
    } catch {
      setMessage("The support ticket could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="portal-request-form" onSubmit={submitTicket}>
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
        Subject
        <input maxLength={160} minLength={3} name="title" required />
      </label>
      <label>
        Category
        <select name="category" required>
          {supportTicketCategories.map((category) => (
            <option key={category} value={category}>{category.replaceAll("_", " ")}</option>
          ))}
        </select>
      </label>
      <label>
        How can we help?
        <textarea maxLength={5000} minLength={10} name="message" required />
      </label>
      <button className="button button-primary" disabled={busy} type="submit">
        {busy ? "Submitting…" : "Open support ticket"}
      </button>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </form>
  );
}
