"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BottomBar from "@/components/BottomBar";
import ClubCardEditor, { type ClubFields } from "@/components/ClubCardEditor";
import TopBar from "@/components/TopBar";
import { chip, mainButton } from "@/components/styles";
import { DEFAULT_CLUB_COLOR } from "@/lib/club-colors";
import { CLUB_IDEAS, DEFAULT_CLUB_EMOJI } from "@/lib/club-details";
import { createClub } from "./actions";

/** The card is the form: type on it, tap the emoji, and it's already the invitation. */
export default function NewClubForm({ homeCity }: { homeCity: string }) {
  const router = useRouter();
  const [club, setClub] = useState<ClubFields>({ name: "", emoji: DEFAULT_CLUB_EMOJI, city: homeCity, color: DEFAULT_CLUB_COLOR });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const typed = club.name.trim();

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!typed || saving) return;
    setSaving(true);
    setError(null);
    const result = await createClub(club).catch(() => ({ error: "Couldn't reach dinnerclub. Check your connection, then try again." }));
    if ("error" in result) {
      setError(result.error);
      setSaving(false);
      return;
    }
    // Replace, so Back doesn't return to a form for a club that already exists
    router.replace(`/clubs/${result.clubId}`);
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="New club" back="/dashboard" />
      <form onSubmit={create} className="flex-1 flex flex-col">
        <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
          <ClubCardEditor club={club} onChange={setClub} />

          <section className="flex flex-col gap-2.5">
            <h2 className="font-body text-sm font-semibold text-ink">Need a name? Borrow one.</h2>
            <div className="flex flex-wrap gap-2">
              {CLUB_IDEAS.map((idea) => (
                <button
                  key={idea.name}
                  type="button"
                  onClick={() => setClub({ ...club, ...idea })}
                  className={chip(false)}
                >
                  {idea.name}
                </button>
              ))}
            </div>
          </section>
        </div>

        <BottomBar>
          {error && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
          <button type="submit" disabled={!typed || saving} className={`${mainButton} [overflow-wrap:anywhere]`}>
            {saving ? "Creating…" : typed ? `Create ${typed}` : "Name your club to start"}
          </button>
        </BottomBar>
      </form>
    </main>
  );
}
