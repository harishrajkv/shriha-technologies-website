"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type FreelancerOption = {
  id: string;
  name: string;
  email: string;
};

type ProjectAssignmentFormProps = {
  projectId: string;
  freelancers: FreelancerOption[];
};

export default function ProjectAssignmentForm({
  projectId,
  freelancers,
}: ProjectAssignmentFormProps) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function assignFreelancer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const freelancerId = new FormData(form).get("freelancerId");
    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        `/api/admin/projects/${encodeURIComponent(projectId)}/assignments`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ freelancerId }),
        },
      );
      const result = (await response.json()) as { message?: string };

      if (!response.ok) {
        setMessage(result.message ?? "The assignment could not be saved.");
        return;
      }

      setMessage(result.message ?? "Freelancer assigned.");
      router.refresh();
    } catch {
      setMessage("The assignment could not be saved. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (freelancers.length === 0) {
    return <p className="portal-field-hint">No eligible unassigned freelancers are available.</p>;
  }

  return (
    <form className="project-assignment-form" onSubmit={assignFreelancer}>
      <label>
        Invite approved freelancer
        <select name="freelancerId" required>
          {freelancers.map((freelancer) => (
            <option key={freelancer.id} value={freelancer.id}>
              {freelancer.name} ({freelancer.email})
            </option>
          ))}
        </select>
      </label>
      <button className="approval-button approval-button-approve" disabled={busy} type="submit">
        {busy ? "Sending invitation…" : "Send invitation"}
      </button>
      {message && <span aria-live="polite" className="portal-form-message" role="status">{message}</span>}
    </form>
  );
}
