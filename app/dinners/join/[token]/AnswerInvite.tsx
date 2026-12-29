"use client";

import { useState, useTransition } from "react";
import { answerOneOffInvite } from "./actions";

export default function AnswerInvite({ token }: { token: string }) {
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function answer(status: "going" | "not_going") {
    setError(null);
    startSaving(async () => {
      try {
        // On a yes or no that saves, this goes to the dinner instead of returning
        const result = await answerOneOffInvite(token, status);
        if (result?.error) setError(result.error);
      } catch {
        setError("Your answer wasn't saved. Check your connection and try again.");
      }
    });
  }

  const button = "w-full font-bold py-4 rounded-xl transition-colors text-sm disabled:opacity-60";
  return (
    <section aria-labelledby="coming" aria-busy={saving}>
      <h2 id="coming" className="font-sans text-lg font-bold text-ink text-center mb-3">Are you coming?</h2>
      <div className="flex gap-3">
        <button type="button" disabled={saving} onClick={() => answer("going")} className={`${button} bg-slate text-white hover:bg-slate-light`}>
          Yes
        </button>
        <button type="button" disabled={saving} onClick={() => answer("not_going")} className={`${button} bg-white text-ink border border-slate/20 hover:bg-black/5`}>
          No
        </button>
      </div>
      <p role="alert" className="text-red-700 text-sm text-center mt-3 empty:hidden">{error}</p>
    </section>
  );
}
