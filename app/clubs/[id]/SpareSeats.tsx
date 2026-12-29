"use client";

import { useState } from "react";
import Confirm from "@/components/Confirm";
import CalendarSheet from "@/components/dinner/CalendarSheet";
import { plainButton, rowButton, sectionHeading, textLink } from "@/components/styles";
import type { SeatView } from "@/lib/club-page";
import { listWith } from "@/lib/nights";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import OfferSeats from "./OfferSeats";
import { answerSeatRequest, askForSeat, takeBackRequest, takeDownOffer } from "./seat-actions";

type Props = {
  clubId: string;
  city: string | null;
  seats: SeatView[];
  /** From an email's "Add to my calendar" */
  calendarFor: string | null;
};

/** Tables people booked and can't use. */
export default function SpareSeats({ clubId, city, seats, calendarFor }: Props) {
  const [offering, setOffering] = useState(false);
  const [calendar, setCalendar] = useState(calendarFor);
  const event = seats.find((seat) => seat.id === calendar)?.event;

  return (
    <section id="spare-seats" className="scroll-mt-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className={sectionHeading}>Spare seats</h2>
        <button type="button" onClick={() => setOffering(true)} className={textLink}>Offer one</button>
      </div>
      {seats.length === 0 && <p className="text-ink-muted">Booked a table you can&apos;t use? Offer the seats to the club.</p>}
      {seats.map((seat) => <Offer key={seat.id} seat={seat} onCalendar={() => setCalendar(seat.id)} />)}
      {offering && <OfferSeats clubId={clubId} city={city} onClose={() => setOffering(false)} />}
      {event && <CalendarSheet event={event} onClose={() => setCalendar(null)} />}
    </section>
  );
}

function Offer({ seat, onCalendar }: { seat: SeatView; onCalendar: () => void }) {
  const [asking, setAsking] = useState(false);
  const { busy, save } = useSave();
  const ids = { seatId: seat.id };
  const small = cn(rowButton, "min-h-[44px] bg-white hover:bg-snow transition-colors disabled:opacity-40");

  return (
    <div className="py-3 border-b border-black/8 flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <div className="flex-1 min-w-0 [overflow-wrap:anywhere]">
          <h3 className="font-body text-base font-bold">{seat.place}</h3>
          <p className="text-[15px] text-ink-muted">{seat.when}</p>
          <p className="text-[15px] text-ink-muted">{seat.from}</p>
          {seat.note && <p className="mt-0.5">&ldquo;{seat.note}&rdquo;</p>}
        </div>
        {!seat.mine && seat.open && seat.asked === null && (
          <button type="button" disabled={busy} aria-label={`Ask for a seat at ${seat.place}`} onClick={() => save(() => askForSeat(ids))} className={small}>{busy ? "Asking…" : "Ask for it"}</button>
        )}
        {seat.asked === "waiting" && (
          <button type="button" disabled={busy} onClick={() => save(() => takeBackRequest(ids))} className={small}>{busy ? "Saving…" : "Take it back"}</button>
        )}
      </div>

      <div aria-live="polite" className="empty:hidden flex flex-col gap-2">
        {seat.asked === "waiting" && <p className="font-semibold">You asked for a seat. You&apos;ll get an email when they answer.</p>}
        {seat.asked === "no" && <p className="font-semibold">Not this time.</p>}
        {seat.asked === "yes" && (
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <p className="font-semibold text-yes">You have a seat.</p>
            <button type="button" onClick={onCalendar} className={textLink}>Add to my calendar</button>
          </div>
        )}
        {seat.given.length > 0 && <p className="font-semibold text-yes [overflow-wrap:anywhere]">{listWith("and", seat.given)} {seat.given.length === 1 ? "has a seat" : "have seats"}. We&apos;ve let them know.</p>}
      </div>

      {seat.waiting.map((request) => (
        <div key={request.id} className="rounded-2xl bg-snow p-4 flex flex-col gap-3">
          <p className="font-bold [overflow-wrap:anywhere]">{request.name} wants a seat</p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" disabled={busy} onClick={() => save(() => answerSeatRequest({ ...ids, requestId: request.id, give: true }))} className={plainButton}>Give it</button>
            <button type="button" disabled={busy} onClick={() => save(() => answerSeatRequest({ ...ids, requestId: request.id, give: false }))} className={plainButton}>No</button>
          </div>
        </div>
      ))}

      {seat.mine && seat.open && (asking ? (
        <Confirm
          question={seat.waiting.length > 0 ? `Take this offer down? ${listWith("and", seat.waiting.map((r) => r.name))} will get an email saying so.` : "Take this offer down?"}
          yes="Take it down"
          busy={busy}
          onYes={() => save(() => takeDownOffer(ids), () => setAsking(false))}
          onNo={() => setAsking(false)}
        />
      ) : (
        <button type="button" onClick={() => setAsking(true)} className={cn(textLink, "self-start text-[15px]")}>Take the offer down</button>
      ))}
    </div>
  );
}
