"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import BottomBar from "@/components/BottomBar";
import { CardShell } from "@/components/ClubCard";
import ClubColorPicker from "@/components/ClubColorPicker";
import EmojiGrid from "@/components/EmojiGrid";
import TopBar from "@/components/TopBar";
import { chip, mainButton } from "@/components/styles";
import { DEFAULT_CLUB_COLOR, clubColors, type ClubColor } from "@/lib/club-colors";
import { CLUB_IDEAS, DEFAULT_CLUB_EMOJI, MAX_CITY, MAX_CLUB_NAME } from "@/lib/club-details";
import { SUPPORTED_CITIES } from "@/lib/editorial";
import { createClub } from "./actions";

/** The card is the form: type on it, tap the emoji, and it's already the invitation. */
export default function NewClubForm({ homeCity }: { homeCity: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(DEFAULT_CLUB_EMOJI);
  const [city, setCity] = useState(homeCity);
  const [color, setColor] = useState<ClubColor>(DEFAULT_CLUB_COLOR);
  const [pickingEmoji, setPickingEmoji] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const c = clubColors(color);
  const typed = name.trim();

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!typed || saving) return;
    setSaving(true);
    setError(null);
    const result = await createClub({ name, emoji, city, color }).catch(() => ({ error: "Couldn't reach dinnerclub. Check your connection, then try again." }));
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
          <CardShell color={color}>
            <button
              type="button"
              onClick={() => setPickingEmoji((open) => !open)}
              aria-label={`Club emoji ${emoji}. Change it`}
              aria-expanded={pickingEmoji}
              className="w-[104px] h-[104px] rounded-full border-2 border-dashed text-[54px] leading-none flex items-center justify-center focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-current"
              style={{ background: c.circle, borderColor: c.smallText }}
            >
              {emoji}
            </button>
            <div>
              {/* The hidden copy makes the box grow with a long name */}
              <div className="grid font-sans font-extrabold text-[23px] leading-tight border-b-2 border-dashed focus-within:border-solid" style={{ borderColor: c.smallText }}>
                <span aria-hidden="true" className="invisible whitespace-pre-wrap [overflow-wrap:anywhere] col-start-1 row-start-1 py-3">{`${name} `}</span>
                <textarea
                  aria-label="Club name"
                  placeholder="Name your club"
                  value={name}
                  rows={1}
                  maxLength={MAX_CLUB_NAME}
                  onChange={(e) => setName(e.target.value.replace(/\n/g, " "))}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }}
                  className="col-start-1 row-start-1 w-full h-full py-3 resize-none overflow-hidden bg-transparent placeholder:text-current focus:outline-none [overflow-wrap:anywhere]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <label htmlFor="club-city" className="text-[15px] shrink-0">Eating in</label>
                <input
                  id="club-city"
                  type="text"
                  value={city}
                  placeholder="your city"
                  maxLength={MAX_CITY}
                  list="club-cities"
                  autoComplete="off"
                  onChange={(e) => setCity(e.target.value)}
                  className="flex-1 min-w-0 h-11 bg-transparent text-base font-bold placeholder:text-current placeholder:font-normal rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-current"
                />
                <datalist id="club-cities">
                  {SUPPORTED_CITIES.map((known) => (
                    <option key={known} value={known.replace(/\b\w/g, (letter) => letter.toUpperCase())} />
                  ))}
                </datalist>
              </div>
            </div>
          </CardShell>

          {pickingEmoji && (
            <EmojiGrid value={emoji} onPick={(next) => { setEmoji(next); setPickingEmoji(false); }} />
          )}

          <ClubColorPicker value={color} onChange={setColor} />

          <section className="flex flex-col gap-2.5">
            <h2 className="font-body text-sm font-semibold text-ink">Need a name? Borrow one.</h2>
            <div className="flex flex-wrap gap-2">
              {CLUB_IDEAS.map((idea) => (
                <button
                  key={idea.name}
                  type="button"
                  onClick={() => { setName(idea.name); setEmoji(idea.emoji); setColor(idea.color); }}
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
