"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type AssignmentOption = {
  projectId: string;
  projectTitle: string;
};

type FreelancerDeliverableFormProps = {
  assignments: AssignmentOption[];
};

export default function FreelancerDeliverableForm({
  assignments,
}: FreelancerDeliverableFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitDeliverable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch("/api/portal/freelancer/deliverables", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          projectId: formData.get("projectId"),
          name: formData.get("name"),
          description: formData.get("description"),
        }),
      });
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "The work summary could not be submitted.");
        return;
      }

      form.reset();
      setMessage(result.message ?? "Work summary submitted for review.");
      router.refresh();
    } catch {
      setMessage("The work summary could not be submitted. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (assignments.length === 0) {
    return <p className="portal-empty">Only currently assigned projects can receive submissions.</p>;
  }

  return (
    <form className="portal-request-form" onSubmit={submitDeliverable}>
      <label>
        Assigned project
        <select name="projectId" required>
          {assignments.map((assignment) => (
            <option key={assignment.projectId} value={assignment.projectId}>
              {assignment.projectTitle}
            </option>
          ))}
        </select>
      </label>
      <label>
        Submission title
        <input maxLength={160} minLength={2} name="name" required />
      </label>
      <label>
        Work summary
        <textarea maxLength={5000} minLength={10} name="description" required />
        <small className="portal-field-hint">
          This records a text summary only; file uploads are not available yet.
        </small>
      </label>
      <button className="button button-primary" disabled={busy} type="submit">
        {busy ? "Submitting…" : "Submit work summary"} {!busy && <span aria-hidden="true">↗</span>}
      </button>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </form>
  );
}
