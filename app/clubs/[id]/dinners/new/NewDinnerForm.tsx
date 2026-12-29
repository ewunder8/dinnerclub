"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardNight } from "@/components/ClubCard";
import NightPicker from "@/components/NightPicker";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import TopBar from "@/components/TopBar";
import { chip, mainButton, sectionHeading } from "@/components/styles";
import { formatNight, listWith, maybePlaces } from "@/lib/nights";
import type { Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { browserTimeZone, isoToZonedInput } from "@/lib/timezone";
import { sendDinner } from "./actions";

type Props = {
  clubId: string;
  club: { name: string; emoji: string | null; city: string | null; color: string | null };
  wishlist: Place[];
  /** Wishlist places the club hasn't tried yet, offered without searching */
  ideas: Place[];
  serverToday: string;
};

/** Tap the nights, add a place or two, send. The card fills in as you go. */
export default function NewDinnerForm({ clubId, club, wishlist, ideas, serverToday }: Props) {
  const router = useRouter();
  const [today, setToday] = useState(serverToday);
  const [nights, setNights] = useState<string[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [finding, setFinding] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setToday(isoToZonedInput(new Date().toISOString(), browserTimeZone()).slice(0, 10)), []);

  const isPicked = (place: Place) => places.some((p) => p.place_id === place.place_id);
  const togglePlace = (place: Place) =>
    setPlaces((now) => (now.some((p) => p.place_id === place.place_id) ? now.filter((p) => p.place_id !== place.place_id) : [...now, place]));
  const shown = [...ideas, ...places.filter((place) => !ideas.some((idea) => idea.place_id === place.place_id))];

  const send = async () => {
    setSending(true);
    setError(null);
    try {
      const supabase = createClient();
      const saved = await Promise.all(places.map((place) => saveRestaurant(supabase, place)));
      if (saved.some((result) => result.error)) throw new Error("place not saved");
      const result = await sendDinner({ clubId, nights, placeIds: places.map((p) => p.place_id), timeZone: browserTimeZone() });
      if ("error" in result) {
        setError(result.error);
        setSending(false);
        return;
      }
      // Replace, so Back doesn't return to a dinner that's already sent
      router.replace(`/clubs/${clubId}/dinners/${result.dinnerId}/sent`);
    } catch {
      setError("Your dinner wasn't sent. Check your connection, then try again.");
      setSending(false);
    }
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="New dinner" back={`/clubs/${clubId}`} />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
        <ClubCard name={club.name} emoji={club.emoji} city={club.city} color={club.color}>
          {nights.length > 0 && (
            <CardNight
              color={club.color}
              when={listWith("or", nights.map((night) => formatNight(night, "short")))}
              where={maybePlaces(places.map((place) => place.name))}
            />
          )}
        </ClubCard>

        <NightPicker nights={nights} onChange={setNights} today={today} />

        {nights.length > 0 && (
          <section className="land flex flex-col gap-2.5">
            <div>
              <h2 className={sectionHeading}>Got a place in mind?</h2>
              <p className="text-[15px] text-ink-muted">Add a few, or leave it to the club.</p>
            </div>
            <button
              type="button"
              onClick={() => setFinding(true)}
              className="min-h-[52px] rounded-xl border border-ink-faint/50 bg-white px-4 flex items-center gap-2.5 text-base text-ink-muted hover:bg-snow transition-colors"
            >
              <Search aria-hidden="true" className="w-5 h-5 shrink-0" strokeWidth={2.2} />
              Search restaurants
            </button>
            {shown.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {shown.map((place) => (
                  <button key={place.place_id} type="button" onClick={() => togglePlace(place)} aria-pressed={isPicked(place)} className={`${chip(isPicked(place))} [overflow-wrap:anywhere]`}>
                    {place.name}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {finding && (
        <Sheet
          title="Add places"
          tall
          onClose={() => setFinding(false)}
          footer={<button type="button" onClick={() => setFinding(false)} className={mainButton}>Done</button>}
        >
          <PlaceFinder wishlist={wishlist} city={club.city} tagFor={(place) => (isPicked(place) ? "Added" : "Add")} onPick={togglePlace} />
        </Sheet>
      )}

      <BottomBar>
        {error && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
        <button type="button" onClick={send} disabled={nights.length === 0 || sending} className={`${mainButton} [overflow-wrap:anywhere]`}>
          {sending ? "Sending…" : nights.length === 0 ? "Pick a night to send" : `Send to ${club.name}`}
        </button>
      </BottomBar>
    </main>
  );
}
