"use client";

import { useState } from "react";
import { joinWaitlist, startBooking, stopBooking, switchPlace, voteAgain } from "@/app/clubs/[id]/dinners/[dinnerId]/booking-actions";
import Confirm from "@/components/Confirm";
import Sheet from "@/components/Sheet";
import { plainButton, rowButton, sectionHeading, textLink } from "@/components/styles";
import type { DinnerPage } from "@/lib/dinner-page";
import { googleMapsUrl, safeWebUrl } from "@/lib/place-links";
import { useSave } from "@/lib/use-save";

type Leaving = { error?: string; stillWaiting?: string };
type Move = { label: string; run: (sure: boolean) => Promise<Leaving> };

/** Getting a table: who's on it, how to book, and where to go if it's full. */
export default function TableSection({ dinner, seats, onGotTable }: { dinner: DinnerPage; seats: number; onGotTable: () => void }) {
  const { id: dinnerId, stage: { moment, button }, place, table, coming } = dinner;
  const [choosing, setChoosing] = useState(false);
  const [ask, setAsk] = useState<{ move: Move; question: string } | null>(null);
  const { busy, save } = useSave();
  if (!table || !place) return null;

  const { others, backups } = table;
  const comingWords = coming === 1 ? "1 person is coming" : `${coming} people are coming`;

  /** Leaving a place asks first when someone else is still waiting there */
  const leave = (move: Move, sure = false) =>
    save(() => move.run(sure), ({ stillWaiting }) => {
      setAsk(stillWaiting ? { move, question: stillWaiting } : null);
      if (!stillWaiting) setChoosing(false);
    });

  const question = ask && (
    <Confirm question={`${ask.question} ${ask.move.label} anyway?`} yes="Yes, go ahead" no="Not yet" busy={busy} onYes={() => leave(ask.move, true)} onNo={() => setAsk(null)} />
  );
  const list = backups.length > 0 && (
    <ul>
      {backups.map((backup) => (
        <li key={backup.placeId} className="flex items-center gap-3 min-h-[68px] py-2 border-b border-black/8">
          <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
            <span className="block font-bold">{backup.name}</span>
            <span className="block text-[15px] text-ink-muted">{backup.about}</span>
          </span>
          <button
            type="button"
            disabled={busy}
            aria-label={`Switch to ${backup.name}`}
            onClick={() => leave({ label: "Switch", run: (sure) => switchPlace({ dinnerId, placeId: backup.placeId, sure }) })}
            className={`${rowButton} min-h-[44px] hover:bg-snow transition-colors disabled:opacity-40`}
          >
            Switch to it
          </button>
        </li>
      ))}
    </ul>
  );
  const again = (
    <button type="button" disabled={busy} onClick={() => leave({ label: "Vote again", run: (sure) => voteAgain({ dinnerId, sure }) })} className={`${textLink} self-start`}>
      Vote again
    </button>
  );
  const giveUp = (
    <button type="button" disabled={busy} onClick={() => save(() => stopBooking({ dinnerId }))} className={`${textLink} self-start`}>I can&apos;t do it after all</button>
  );
  const pickAnother = (words: string) => <button type="button" onClick={() => setChoosing(true)} className={`${textLink} self-start`}>{words}</button>;

  const website = safeWebUrl(place.website);
  const out = { target: "_blank", rel: "noopener noreferrer", className: plainButton };

  return (
    <section className="flex flex-col gap-3">
      {moment === "open" && (
        <>
          <div>
            <h2 className={sectionHeading}>No table yet</h2>
            <p className="text-ink-muted">{[others, coming > 0 && `${comingWords}.`, "Whoever books it, everyone else gets an email."].filter(Boolean).join(" ")}</p>
          </div>
          {button === null && <button type="button" disabled={busy} onClick={() => save(() => startBooking({ dinnerId }))} className={plainButton}>I&apos;ll try too</button>}
          <button type="button" onClick={onGotTable} className={`${textLink} self-start`}>I already have a table</button>
          {dinner.isHost && pickAnother("Pick another place")}
        </>
      )}

      {moment === "trying" && (
        <>
          <div>
            <h2 className={sectionHeading}>Book a table for {seats}</h2>
            <p className="text-ink-muted">{others ? `${others} The first one to get a table wins.` : "Everyone can see that you're on it."}</p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {website && <a href={website} {...out}>Their website</a>}
            {place.phone && <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className={plainButton}>Call them</a>}
            {!website && !place.phone && <a href={googleMapsUrl(place.name, place.place_id)} {...out} className={`${plainButton} col-span-2`}>Find them on Google Maps</a>}
          </div>
          <button type="button" disabled={busy} onClick={() => save(() => joinWaitlist({ dinnerId }))} className={`${textLink} self-start`}>They&apos;re full. Join the waitlist</button>
          {list && (
            <div>
              <h3 className="font-body text-[15px] text-ink-muted">Next favorites, if it&apos;s full</h3>
              {list}
            </div>
          )}
          {!choosing && question}
          {!list && pickAnother("Pick another place")}
          {giveUp}
        </>
      )}

      {moment === "waiting" && (
        <>
          <div>
            <h2 className={sectionHeading}>You&apos;re watching for a table</h2>
            <p className="text-ink-muted [overflow-wrap:anywhere]">
              {place.name} is full{dinner.day && ` on ${dinner.day}`}. Everyone can see that you&apos;re on the waitlist.{others && ` ${others}`}
            </p>
          </div>
          {pickAnother("No luck. Pick another place")}
          {giveUp}
        </>
      )}

      {choosing && (
        <Sheet title="Pick another place" onClose={() => { setChoosing(false); setAsk(null); }}>
          {list || <p className="text-ink-muted">Nobody suggested another place.</p>}
          {question}
          <div>
            <p className="text-[15px] text-ink-muted">None of these? Everyone can suggest and vote again. The votes so far are kept.</p>
            {again}
          </div>
        </Sheet>
      )}
    </section>
  );
}
