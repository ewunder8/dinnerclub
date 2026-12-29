"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Sheet from "@/components/Sheet";
import { field, mainButton } from "@/components/styles";
import { cleanBeliUrl } from "@/lib/place-links";
import { createClient } from "@/lib/supabase/client";
import { BELI_PROBLEM } from "./SuggestPlace";

/** Adds or changes a restaurant's Beli link. Anyone in the club can. */
export default function BeliLinkSheet({ place, onClose }: { place: { place_id: string; name: string; beli_url: string | null }; onClose: () => void }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const beliUrl = cleanBeliUrl(String(new FormData(e.currentTarget).get("beli") ?? ""));
    if (!beliUrl) {
      setError(BELI_PROBLEM);
      return;
    }
    setSaving(true);
    setError(null);
    const { data } = await createClient().from("restaurant_cache").update({ beli_url: beliUrl }).eq("place_id", place.place_id).select("place_id");
    setSaving(false);
    if (!data?.length) {
      setError("That wasn't saved. Try again.");
      return;
    }
    onClose();
    router.refresh();
  };

  return (
    <Sheet title={`${place.name} on Beli`} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2 font-bold">
          Beli link
          <input name="beli" inputMode="url" required autoFocus defaultValue={place.beli_url ?? ""} placeholder="Paste it from Beli's Share button" className={`${field} font-normal`} />
        </label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={saving} className={mainButton}>{saving ? "Saving…" : "Save link"}</button>
      </form>
    </Sheet>
  );
}
