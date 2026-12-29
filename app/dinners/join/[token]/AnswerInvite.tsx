"use client";

import { useState, useTransition } from "react";
import { mainButton, plainButton } from "@/components/styles";
import { oneOffCompletePath, type OneOffAnswer } from "@/lib/one-off-link";
import { loginPath } from "@/lib/return-path";
import { cn } from "@/lib/utils";
import { answerOneOffInvite } from "./actions";

const CHOICES: [OneOffAnswer, string][] = [["going", "Yes"], ["not_going", "No"]];

/** Yes or No. Saved right away for someone signed in. For everyone else, the answer waits until they are. */
export default function AnswerInvite({ token, host, signedIn }: { token: string; host: string; signedIn: boolean }) {
  const [saving, start] = useTransition();
  const [answer, setAnswer] = useState<OneOffAnswer | null>(null);
  const [error, setError] = useState<string | null>(null);

  const tap = (choice: OneOffAnswer) => {
    setAnswer(choice);
    setError(null);
    if (!signedIn) return;
    start(async () => {
      // When it saves, this goes to the dinner instead of returning
      const result = await answerOneOffInvite(token, choice).catch(() => ({ error: "Your answer wasn't saved. Check your connection and try again." }));
      if (result?.error) setError(result.error);
    });
  };

  const path = answer && oneOffCompletePath(token, answer);
  return (
    <>
      <section aria-labelledby="coming" aria-busy={saving} className="flex flex-col gap-3">
        <h2 id="coming" className="font-sans text-xl font-extrabold">Are you coming?</h2>
        <div className="grid grid-cols-2 gap-2">
          {CHOICES.map(([choice, words]) => (
            <button
              key={choice}
              type="button"
              disabled={saving}
              aria-pressed={answer === choice}
              onClick={() => tap(choice)}
              className={cn(plainButton, answer === choice && (choice === "going" ? "bg-yes border-yes text-white hover:bg-yes" : "bg-ink-muted border-ink-muted text-white hover:bg-ink-muted"))}
            >
              {words}
            </button>
          ))}
        </div>
        <p role="alert" className="text-red-700 text-sm empty:hidden">{error}</p>
      </section>
      {!signedIn && path && (
        <section aria-live="polite" className="land rounded-2xl bg-snow p-5 flex flex-col gap-3">
          <h2 className="font-body text-lg font-bold">{answer === "going" ? "Save your seat" : `Let ${host} know`}</h2>
          <p>Make a free account so {host} knows it&apos;s you. Your answer is kept.</p>
          {/* Plain links: opening that page is what saves the answer, so it must never load early */}
          <a href={loginPath(path, { signup: true })} className={mainButton}>Continue</a>
          <a href={loginPath(path)} className={plainButton}>I have an account</a>
        </section>
      )}
    </>
  );
}
