"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

export type SupportTicketMessageView = {
  id: string;
  body: string;
  createdAt: string;
  authorName: string;
  authorRole: string;
};

type SupportTicketConversationProps = {
  messages: SupportTicketMessageView[];
  replyUrl: string;
  allowReply: boolean;
};

export default function SupportTicketConversation({
  messages,
  replyUrl,
  allowReply,
}: SupportTicketConversationProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submitReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(replyUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: data.get("message") }),
      });
      const result = (await response.json()) as { message?: string };
      if (!response.ok) {
        setMessage(result.message ?? "The reply could not be saved.");
        return;
      }
      form.reset();
      setMessage(result.message ?? "Reply added.");
      router.refresh();
    } catch {
      setMessage("The reply could not be saved. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="support-ticket-conversation">
      <div className="support-ticket-messages">
        {[...messages].reverse().map((entry) => (
          <article className="support-ticket-message" key={entry.id}>
            <p>{entry.body}</p>
            <p className="portal-field-hint">
              {entry.authorName} · {entry.authorRole} · {new Date(entry.createdAt).toLocaleString("en-GB")}
            </p>
          </article>
        ))}
      </div>
      {allowReply && (
        <form className="portal-request-form" onSubmit={submitReply}>
          <label>
            Reply
            <textarea maxLength={5000} minLength={10} name="message" required />
          </label>
          <button className="button button-primary" disabled={busy} type="submit">
            {busy ? "Sending…" : "Send reply"}
          </button>
          {message && <p aria-live="polite" className="portal-form-message" role="status">{message}</p>}
        </form>
      )}
    </div>
  );
}
