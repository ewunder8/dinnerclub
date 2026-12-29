"use client";

import { useState, type FormEvent } from "react";
import NightPicker from "@/components/NightPicker";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import Stepper from "@/components/Stepper";
import TimePicker from "@/components/TimePicker";
import { field, mainButton, sectionHeading, textLink } from "@/components/styles";
import { todayIn } from "@/lib/nights";
import { placeLine, type Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { MAX_SPARE_SEATS, SEAT_NAME_LENGTH, SEAT_NOTE_LENGTH } from "@/lib/seats";
import { createClient } from "@/lib/supabase/client";
import { browserTimeZone } from "@/lib/timezone";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { offerSeats } from "./seat-actions";

/** Which table, then when, how many, and a note if you like. */
export default function OfferSeats({ clubId, city, onClose }: { clubId: string; city: string | null; onClose: () => void }) {
  const [place, setPlace] = useState<Place | null>(null);
  /** The place's name when search can't find it, or is down */
  const [typed, setTyped] = useState("");
  const [typing, setTyping] = useState(false);
  const [named, setNamed] = useState(false);
  const [night, setNight] = useState("");
  const [time, setTime] = useState("");
  const [seats, setSeats] = useState(1);
  const [note, setNote] = useState("");
  const { busy, save } = useSave();

  if (!place && !named) {
    return typing ? (
      <Sheet
        title="Offer a seat"
        tall
        onClose={onClose}
        onBack={() => setTyping(false)}
        footer={<button type="submit" form="seat-place" disabled={!typed.trim()} className={mainButton}>Next</button>}
      >
        <form id="seat-place" onSubmit={(e) => { e.preventDefault(); if (typed.trim()) setNamed(true); }}>
          <label className="flex flex-col gap-2 font-bold">
            Where is the table?
            <input value={typed} onChange={(e) => setTyped(e.target.value)} maxLength={SEAT_NAME_LENGTH} autoFocus placeholder="Name of the place" className={`${field} font-normal`} />
          </label>
        </form>
      </Sheet>
    ) : (
      <Sheet title="Offer a seat" tall onClose={onClose}>
        <p className="font-bold -mb-1">Where is the table?</p>
        <PlaceFinder wishlist={[]} city={city} tagFor={() => "Choose"} onPick={setPlace} />
        <button type="button" onClick={() => setTyping(true)} className={cn(textLink, "self-start")}>Type the name instead</button>
      </Sheet>
    );
  }

  const ready = night !== "" && time !== "";
  const offer = (e: FormEvent) => {
    e.preventDefault();
    if (!ready || busy) return;
    save(async () => {
      if (place && (await saveRestaurant(createClient(), place)).error) return { error: "That wasn't saved. Try again." };
      return offerSeats({ clubId, placeId: place?.place_id ?? null, name: place?.name ?? typed, night, time, timeZone: browserTimeZone(), seats, note });
    }, onClose);
  };

  return (
    <Sheet
      title={place?.name ?? typed.trim()}
      tall
      onClose={onClose}
      onBack={() => { setPlace(null); setNamed(false); }}
      footer={
        <button type="submit" form="offer-seat" disabled={!ready || busy} className={mainButton}>
          {busy ? "Offering it…" : ready ? "Offer it to the club" : "Add the night and time"}
        </button>
      }
    >
      {place && <p className="text-ink-muted -mt-2">{placeLine(place)}</p>}
      <form id="offer-seat" onSubmit={offer} className="flex flex-col gap-6">
        <NightPicker nights={night ? [night] : []} onChange={([day]) => setNight(day ?? "")} today={todayIn(browserTimeZone())} max={1} title="Which night?" />
        <TimePicker label="What time?" value={time} onChange={setTime} />
        <div className="flex items-center justify-between gap-3">
          <h3 className={sectionHeading}>How many seats?</h3>
          <Stepper value={seats} min={1} max={MAX_SPARE_SEATS} one="seat" onChange={setSeats} />
        </div>
        <label className="flex flex-col gap-2 font-bold">
          Anything to add? You can skip this.
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={SEAT_NOTE_LENGTH} placeholder="Window table, split the bill" className={`${field} font-normal`} />
        </label>
        <p className="text-[15px] text-ink-muted -mt-3">The club gets an email about it.</p>
      </form>
    </Sheet>
  );
}
