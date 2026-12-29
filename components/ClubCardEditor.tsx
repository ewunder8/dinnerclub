"use client";

import { useState } from "react";
import { clubColors, type ClubColor } from "@/lib/club-colors";
import { MAX_CITY, MAX_CLUB_NAME } from "@/lib/club-details";
import { SUPPORTED_CITIES } from "@/lib/editorial";
import { CardShell } from "./ClubCard";
import ClubColorPicker from "./ClubColorPicker";
import EmojiGrid from "./EmojiGrid";

export type ClubFields = { name: string; emoji: string; city: string; color: ClubColor };

/** A club's card you can type on: tap the emoji, the name or the city. For a new club, and for changing one. Goes inside a <form>. */
export default function ClubCardEditor({ club, onChange }: { club: ClubFields; onChange: (club: ClubFields) => void }) {
  const [pickingEmoji, setPickingEmoji] = useState(false);
  const c = clubColors(club.color);
  const set = (change: Partial<ClubFields>) => onChange({ ...club, ...change });

  return (
    <>
      <CardShell color={club.color}>
        <button
          type="button"
          onClick={() => setPickingEmoji((open) => !open)}
          aria-label={`Club emoji ${club.emoji}. Change it`}
          aria-expanded={pickingEmoji}
          className="w-[104px] h-[104px] rounded-full border-2 border-dashed text-[54px] leading-none flex items-center justify-center focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-current"
          style={{ background: c.circle, borderColor: c.smallText }}
        >
          {club.emoji}
        </button>
        <div>
          {/* The hidden copy makes the box grow with a long name */}
          <div className="grid font-sans font-extrabold text-[23px] leading-tight border-b-2 border-dashed focus-within:border-solid" style={{ borderColor: c.smallText }}>
            <span aria-hidden="true" className="invisible whitespace-pre-wrap [overflow-wrap:anywhere] col-start-1 row-start-1 py-3">{`${club.name} `}</span>
            <textarea
              aria-label="Club name"
              placeholder="Name your club"
              value={club.name}
              rows={1}
              maxLength={MAX_CLUB_NAME}
              onChange={(e) => set({ name: e.target.value.replace(/\n/g, " ") })}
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
              value={club.city}
              placeholder="your city"
              maxLength={MAX_CITY}
              list="club-cities"
              autoComplete="off"
              onChange={(e) => set({ city: e.target.value })}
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
        <EmojiGrid value={club.emoji} onPick={(next) => { set({ emoji: next }); setPickingEmoji(false); }} />
      )}

      <ClubColorPicker value={club.color} onChange={(color) => set({ color })} />
    </>
  );
}
