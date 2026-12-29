"use client";

import { useState } from "react";
import BottomBar from "@/components/BottomBar";
import { mainButton, plainButton, textLink } from "@/components/styles";
import type { SavedPlace } from "@/lib/club-page";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import AddPlace from "./AddPlace";
import { removePlace } from "./place-actions";

type Props = {
  clubId: string;
  city: string | null;
  places: SavedPlace[];
  /** Said when there are none */
  empty: string;
  /** The Places tab, where adding one is the main button */
  wholeTab?: boolean;
};

export default function SavedPlaces({ clubId, city, places, empty, wholeTab = false }: Props) {
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const { busy, save } = useSave();

  const list = (
    <>
      {places.length === 0 && <p className="text-ink-muted">{empty}</p>}
      {places.length > 0 && wholeTab && <p className="text-ink-muted">Everyone&apos;s saved places. They show up first when you plan a dinner.</p>}
      <ul>
        {places.map((place) => (
          <li key={place.id} className="flex items-start gap-3 py-3 border-b border-black/8">
            <div className="flex-1 min-w-0 flex flex-col gap-0.5 [overflow-wrap:anywhere]">
              <p className="font-bold">{place.name}</p>
              {place.about && <p className="text-[15px] text-ink-muted">{place.about}</p>}
              {place.note && <p>&ldquo;{place.note}&rdquo;</p>}
              <p className="text-sm text-ink-muted">{place.addedBy}</p>
            </div>
            {place.canRemove && (
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove ${place.name}`}
                onClick={() => { setRemoving(place.id); save(() => removePlace({ clubId, savedId: place.id }), `${place.name} is off the list.`); }}
                className={cn(textLink, "text-[15px] shrink-0")}
              >
                {busy && removing === place.id ? "Removing…" : "Remove"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </>
  );
  const sheet = adding && <AddPlace clubId={clubId} city={city} saved={places.map((place) => place.placeId)} onClose={() => setAdding(false)} />;

  if (!wholeTab) {
    return (
      <>
        {list}
        <button type="button" onClick={() => setAdding(true)} className={plainButton}>Add a place</button>
        {sheet}
      </>
    );
  }
  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-2">{list}</div>
      <BottomBar>
        <button type="button" onClick={() => setAdding(true)} className={mainButton}>Add a place</button>
      </BottomBar>
      {sheet}
    </>
  );
}
