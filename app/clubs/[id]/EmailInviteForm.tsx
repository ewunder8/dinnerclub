"use client";

import { useId, useState, type FormEvent } from "react";
import { field } from "@/components/styles";
import { emailInvite } from "./actions";

export default function EmailInviteForm({ token }: { token: string }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || sending) return;
    setSending(true);
    setError(null);
    setSentTo(null);
    const result = await emailInvite({ to: email, token }).catch(() => ({ error: "It wasn't sent. Check your connection, then try again." }));
    setSending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSentTo(email.trim());
    setEmail("");
  };

  return (
    <form onSubmit={send} className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-semibold text-ink">Or email one person</label>
      <div className="flex gap-2">
        <input
          id={id}
          type="email"
          placeholder="friend@example.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className={`${field} min-w-0 flex-1`}
        />
        <button
          type="submit"
          disabled={sending}
          className="shrink-0 min-h-[48px] bg-slate text-white text-base font-bold px-5 rounded-xl hover:bg-slate-light transition-colors disabled:opacity-40"
        >
          {sending ? "Sending…" : "Send"}
        </button>
      </div>
      <p aria-live="polite" className={sentTo ? "text-sm font-semibold text-yes [overflow-wrap:anywhere]" : "sr-only"}>
        {sentTo && `Invite sent to ${sentTo}.`}
      </p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </form>
  );
}
