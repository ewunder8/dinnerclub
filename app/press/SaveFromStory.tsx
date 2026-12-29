"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ClubTile from "@/components/ClubTile";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import { mainButton, rowButton, sectionHeading, textLink } from "@/components/styles";
import { savePlace } from "@/app/clubs/[id]/place-actions";
import { afterLookup, guessPlace, matchingPlaces, type SaveScreen } from "@/lib/news-place";
import { placeLine, type Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { findRestaurants } from "@/lib/use-restaurant-search";
import type { NewsClub } from "./NewsFeed";

export type SavedPlace = { club: NewsClub; place: Place; savedId: string };

type Props = { headline: string; cityName: string; clubs: NewsClub[]; onClose: () => void; onSaved: (saved: SavedPlace) => void };

/** From a story to a club's wishlist. Guesses the place from the headline, and always shows its address before anything is saved. */
export default function SaveFromStory({ headline, cityName, clubs, onClose, onSaved }: Props) {
  const [guess] = useState(() => (clubs.length > 0 ? guessPlace(headline) : null));
  const [screen, setScreen] = useState<SaveScreen | "looking">(guess ? "looking" : "find");
  const [matches, setMatches] = useState<Place[]>([]);
  const [place, setPlace] = useState<Place | null>(null);
  const [savingTo, setSavingTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!guess) return;
    let closed = false;
    findRestaurants(guess, cityName).then(({ results }) => {
      if (closed) return;
      const found = matchingPlaces(guess, results);
      setMatches(found);
      setPlace(found.length === 1 ? found[0] : null);
      setScreen(afterLookup(found));
    });
    return () => { closed = true; };
  }, [guess, cityName]);

  if (clubs.length === 0) {
    return (
      <Sheet title="Wishlists belong to a club" onClose={onClose}>
        <p className="text-ink-muted">Start one, and the places you save are there when it&apos;s time to pick.</p>
        <Link href="/clubs/new" className={mainButton}>Create a club</Link>
      </Sheet>
    );
  }

  const search = () => { setError(null); setScreen("find"); };
  const choose = (picked: Place) => { setPlace(picked); setError(null); setScreen("clubs"); };
  const suggested = !!place && matches.length === 1 && place === matches[0];

  const saveTo = async (club: NewsClub) => {
    if (!place || savingTo) return;
    setSavingTo(club.id);
    setError(null);
    const save = async () => {
      if ((await saveRestaurant(createClient(), place)).error) return { error: "That wasn't saved. Try again." };
      return savePlace({ clubId: club.id, placeId: place.place_id, note: "" });
    };
    const result: { error?: string; savedId?: string } = await save().catch(() => ({ error: "That wasn't saved. Check your connection, then try again." }));
    if (result.savedId) return onSaved({ club, place, savedId: result.savedId });
    setError(result.error ?? "That wasn't saved. Try again.");
    setSavingTo(null);
  };

  const title = { looking: "Save a place", find: "Which place?", which: "Which one is it?", clubs: suggested ? "Is it this place?" : "Save this place" }[screen];

  return (
    <Sheet title={title} tall={screen === "find"} onClose={onClose}>
      <p className="-mt-2 text-[15px] text-ink-muted [overflow-wrap:anywhere]">From &ldquo;{headline}&rdquo;</p>

      {screen === "looking" && <p role="status" className="py-6">Looking for {guess}…</p>}

      {screen === "find" && <PlaceFinder wishlist={[]} hint="Type the name from the story." city={cityName} tagFor={() => "Choose"} onPick={choose} />}

      {screen === "which" && (
        <>
          <ul>
            {matches.map((found) => (
              <li key={found.place_id} className="border-b border-black/8">
                <button type="button" onClick={() => choose(found)} className="w-full min-h-[72px] py-2.5 flex items-center gap-3 text-left hover:bg-snow transition-colors">
                  <PlaceWords place={found} />
                  <span className={rowButton}>Choose</span>
                </button>
              </li>
            ))}
          </ul>
          <button type="button" onClick={search} className={`${textLink} self-start`}>Not one of these? Search instead</button>
        </>
      )}

      {screen === "clubs" && place && (
        <>
          <div className="rounded-2xl bg-snow px-4 py-3.5 flex"><PlaceWords place={place} /></div>
          <section>
            <h3 className={sectionHeading}>Whose wishlist?</h3>
            <ul>
              {clubs.map((club) => {
                const already = club.saved.includes(place.place_id);
                const count = club.saved.length;
                return (
                  <li key={club.id} className="border-b border-black/8 last:border-0">
                    <button type="button" disabled={already || !!savingTo} onClick={() => saveTo(club)} className="w-full min-h-[68px] py-2.5 flex items-center gap-3.5 text-left enabled:hover:bg-snow transition-colors">
                      <ClubTile emoji={club.emoji} color={club.color} />
                      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                        <span className="block font-bold">{club.name}</span>
                        <span className="block text-sm text-ink-muted">
                          {savingTo === club.id ? "Saving…" : already ? "Already on the wishlist" : count === 0 ? "Nothing saved yet" : `${count} ${count === 1 ? "place" : "places"} saved`}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
          <p role="alert" className="text-red-700 empty:hidden">{error}</p>
          <button type="button" onClick={search} disabled={!!savingTo} className={`${textLink} self-start`}>{suggested ? "Not this place? Search instead" : "Choose a different place"}</button>
        </>
      )}
    </Sheet>
  );
}

function PlaceWords({ place }: { place: Place }) {
  return (
    <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
      <span className="block font-bold">{place.name}</span>
      <span className="block text-sm text-ink-muted">{placeLine(place)}</span>
    </span>
  );
}
