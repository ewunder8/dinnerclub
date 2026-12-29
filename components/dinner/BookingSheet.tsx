"use client";

import { useState } from "react";
import { changeBooking, confirmReservation, type Platform } from "@/app/clubs/[id]/dinners/[dinnerId]/booking-actions";
import Sheet from "@/components/Sheet";
import Stepper from "@/components/Stepper";
import TimePicker from "@/components/TimePicker";
import { chip, field, mainButton, sectionHeading, textLink } from "@/components/styles";
import type { DinnerPage } from "@/lib/dinner-page";
import { formatNight, todayIn } from "@/lib/nights";
import { PLATFORMS } from "@/lib/platforms";
import { browserTimeZone } from "@/lib/timezone";
import { useSave } from "@/lib/use-save";

/** "You got a table!": only the time has to be filled in. Also changes a booking that's already there. */
export default function BookingSheet({ dinner, seats: suggested, onClose }: { dinner: DinnerPage; seats: number; onClose: () => void }) {
  const { booking } = dinner;
  const timeZone = browserTimeZone();
  const [time, setTime] = useState(dinner.clock ?? "");
  const [night, setNight] = useState(dinner.night ?? todayIn(timeZone));
  const [seats, setSeats] = useState(booking?.seats ?? suggested);
  const [platform, setPlatform] = useState<Platform | null>(booking?.platform ?? null);
  const [confirmation, setConfirmation] = useState(booking?.confirmation ?? "");
  const [more, setMore] = useState(!!booking);
  const { busy, save } = useSave();
  const moved = !!booking && (time !== dinner.clock || night !== dinner.night);

  const book = () => {
    const placeId = dinner.place!.place_id;
    const details = { dinnerId: dinner.id, placeId, night, time, timeZone, seats, platform, confirmation };
    save(() => (booking ? changeBooking : confirmReservation)(details), onClose);
  };

  return (
    <Sheet
      title={booking ? "Change the booking" : "You got a table!"}
      onClose={onClose}
      footer={
        <button type="button" onClick={book} disabled={!time || !night || busy} className={mainButton}>
          {busy ? "Saving…" : !time ? "Pick a time" : booking ? "Save the change" : "Put it on the card"}
        </button>
      }
    >
      <TimePicker label={night ? `What time on ${formatNight(night)}?` : "What time?"} value={time} onChange={setTime} />

      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="block font-bold">Table for</span>
          <span className="block text-[15px] text-ink-muted">{dinner.coming === 1 ? "1 person" : `${dinner.coming} people`} said yes</span>
        </span>
        <Stepper value={seats} min={1} max={50} one="seat" onChange={setSeats} />
      </div>

      {more ? (
        <div className="land flex flex-col gap-4">
          <section className="flex flex-col gap-2.5">
            <h3 className={sectionHeading}>Booked with</h3>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map(({ value, name }) => (
                <button key={value} type="button" aria-pressed={platform === value} onClick={() => setPlatform(platform === value ? null : value)} className={chip(platform === value)}>{name}</button>
              ))}
            </div>
          </section>
          <label className="flex flex-col gap-2 font-bold">
            Confirmation number
            <input value={confirmation} maxLength={50} onChange={(e) => setConfirmation(e.target.value)} className={`${field} font-normal`} />
          </label>
          <label className="flex flex-col gap-2 font-bold">
            {booking ? "Night" : "Night, if it changed"}
            <input type="date" value={night} min={todayIn(timeZone)} onChange={(e) => setNight(e.target.value)} className={`${field} font-normal`} />
          </label>
        </div>
      ) : (
        <button type="button" onClick={() => setMore(true)} className={`${textLink} self-start text-left`}>Add a confirmation number or a new night</button>
      )}

      {moved && (
        <p className="land rounded-xl bg-snow px-4 py-3 text-[15px]">
          Everyone who hasn&apos;t said no gets an email about the change. Change it with the restaurant too. We can&apos;t do that for you.
        </p>
      )}
    </Sheet>
  );
}
