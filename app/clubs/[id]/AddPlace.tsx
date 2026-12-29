"use client";

import { useState, type FormEvent } from "react";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import { field, mainButton } from "@/components/styles";
import { placeLine, type Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { useSave } from "@/lib/use-save";
import { savePlace } from "./place-actions";

/** Find a place, then say why, if you like. */
export default function AddPlace({ clubId, city, saved, onClose }: { clubId: string; city: string | null; saved: string[]; onClose: () => void }) {
  const [place, setPlace] = useState<Place | null>(null);
  const { busy, save } = useSave();

  if (!place) {
    return (
      <Sheet title="Add a place" tall onClose={onClose}>
        <PlaceFinder wishlist={[]} city={city} tagFor={(found) => (saved.includes(found.place_id) ? "On the list" : "Choose")} onPick={setPlace} />
      </Sheet>
    );
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const note = String(new FormData(e.currentTarget).get("note") ?? "");
    save(async () => {
      if ((await saveRestaurant(createClient(), place)).error) return { error: "That wasn't saved. Try again." };
      return savePlace({ clubId, placeId: place.place_id, note });
    }, onClose);
  };

  return (
    <Sheet
      title={place.name}
      tall
      onClose={onClose}
      onBack={() => setPlace(null)}
      footer={<button type="submit" form="add-place" disabled={busy} className={mainButton}>{busy ? "Saving…" : "Save it for the club"}</button>}
    >
      <p className="text-ink-muted -mt-2">{placeLine(place)}</p>
      <form id="add-place" onSubmit={submit}>
        <label className="flex flex-col gap-2 font-bold">
          Why this one? You can skip this.
          <input name="note" maxLength={200} autoFocus placeholder="Best dumplings in town" className={`${field} font-normal`} />
        </label>
      </form>
    </Sheet>
  );
}
