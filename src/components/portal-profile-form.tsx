"use client";

import { FormEvent, useState } from "react";

type PortalProfileFormProps = {
  name: string;
  email: string;
  organizationName: string | null;
  phoneNumber: string | null;
};

export default function PortalProfileForm({
  name,
  email,
  organizationName,
  phoneNumber,
}: PortalProfileFormProps) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const data = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/portal/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          organizationName: data.get("organizationName") || null,
          phoneNumber: data.get("phoneNumber") || null,
        }),
      });

      const result = (await response.json()) as { message?: string };
      setMessage(
        response.ok
          ? "Profile saved."
          : result.message ?? "Profile could not be saved.",
      );
    } catch {
      setMessage("Profile could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="portal-profile-form" onSubmit={saveProfile}>
      <label>
        Full name
        <input autoComplete="name" defaultValue={name} maxLength={100} minLength={2} name="name" required />
      </label>
      <label>
        Email address
        <input autoComplete="email" disabled readOnly type="email" value={email} />
        <small>Contact support if you need to change your email address.</small>
      </label>
      <label>
        Organisation
        <input autoComplete="organization" defaultValue={organizationName ?? ""} maxLength={160} name="organizationName" />
      </label>
      <label>
        Phone number
        <input autoComplete="tel" defaultValue={phoneNumber ?? ""} maxLength={40} name="phoneNumber" type="tel" />
      </label>
      <button className="button button-primary" disabled={busy} type="submit">
        {busy ? "Saving…" : "Save profile"} {!busy && <span aria-hidden="true">↗</span>}
      </button>
      {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
    </form>
  );
}
