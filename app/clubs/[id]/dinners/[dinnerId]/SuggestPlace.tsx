"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import { field, mainButton, textLink } from "@/components/styles";
import { cleanBeliUrl } from "@/lib/place-links";
import { placeLine, type Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { suggestPlace } from "./planning-actions";

type Props = {
  dinnerId: string;
  city: string | null;
  wishlist: Place[];
  /** place_ids already suggested */
  listed: string[];
  onClose: () => void;
};

export const BELI_PROBLEM = "That isn't a Beli link. Copy it from Beli's Share button.";

/** Find a place, then say what's good there. Both extras can be skipped. */
export default function SuggestPlace({ dinnerId, city, wishlist, listed, onClose }: Props) {
  const router = useRouter();
  const [place, setPlace] = useState<Place | null>(null);
  const [withBeli, setWithBeli] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggest = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!place) return;
    const form = new FormData(e.currentTarget);
    const pasted = String(form.get("beli") ?? "").trim();
    const beliUrl = pasted ? cleanBeliUrl(pasted) : null;
    if (pasted && !beliUrl) {
      setError(BELI_PROBLEM);
      return;
    }

    setSaving(true);
    setError(null);
    const save = async () => {
      if ((await saveRestaurant(createClient(), place, beliUrl)).error) return { error: "That wasn't saved. Try again." };
      return suggestPlace({ dinnerId, placeId: place.place_id, note: String(form.get("note") ?? "") });
    };
    const result = await save().catch(() => ({ error: "That wasn't saved. Check your connection and try again." }));
    setSaving(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    toast.success(`${place.name} is on the list.`);
    onClose();
    router.refresh();
  };

  if (!place) {
    return (
      <Sheet title="Suggest a place" tall onClose={onClose}>
        <PlaceFinder
          wishlist={wishlist}
          city={city}
          tagFor={(found) => (listed.includes(found.place_id) ? "On the list" : "Choose")}
          onPick={setPlace}
        />
      </Sheet>
    );
  }

  return (
    <Sheet
      title={place.name}
      tall
      onClose={onClose}
      onBack={() => { setPlace(null); setError(null); }}
      footer={
        <>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button type="submit" form="suggest-place" disabled={saving} className={`${mainButton} [overflow-wrap:anywhere]`}>
            {saving ? "Adding it…" : `Suggest ${place.name}`}
          </button>
        </>
      }
    >
      <p className="text-ink-muted -mt-2">{placeLine(place)}</p>
      <form id="suggest-place" onSubmit={suggest} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 font-bold">
          What&apos;s good there?
          <input name="note" maxLength={80} autoFocus placeholder="Skip this if you like" className={`${field} font-normal`} />
        </label>
        {withBeli ? (
          <label className="land flex flex-col gap-2 font-bold">
            Beli link
            <input name="beli" inputMode="url" autoFocus placeholder="Paste it from Beli's Share button" className={`${field} font-normal`} />
          </label>
        ) : (
          <button type="button" onClick={() => setWithBeli(true)} className={`${textLink} self-start`}>Add a Beli link</button>
        )}
      </form>
    </Sheet>
  );
}
