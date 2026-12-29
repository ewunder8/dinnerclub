"use client";

import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { closeGuestList, markCompleted, rsvpDinner, saveRating } from "@/app/clubs/[id]/dinners/[dinnerId]/actions";
import { startBooking } from "@/app/clubs/[id]/dinners/[dinnerId]/booking-actions";
import BeliLinkSheet from "@/app/clubs/[id]/dinners/[dinnerId]/BeliLinkSheet";
import Confirm from "@/components/Confirm";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardFaces, CardNight } from "@/components/ClubCard";
import PlaceLinks from "@/components/PlaceLinks";
import TopBar from "@/components/TopBar";
import { barButton, mainButton, sectionHeading, textLink } from "@/components/styles";
import { CANCELLED, clubColors } from "@/lib/club-colors";
import type { Arriving, DinnerPage, Guest } from "@/lib/dinner-page";
import { directionsUrl } from "@/lib/place-links";
import { placeDetails, shortAddress } from "@/lib/place-text";
import { platformName } from "@/lib/platforms";
import type { RatingAnswers } from "@/lib/ratings";
import { shareLink } from "@/lib/share-link";
import { useSave } from "@/lib/use-save";
import BookingSheet from "./BookingSheet";
import CalendarSheet from "./CalendarSheet";
import ComingList from "./ComingList";
import Notes from "./Notes";
import { RatingForm, RatingSummary } from "./Rating";
import TableSection from "./TableSection";

type Props = { dinner: DinnerPage; arriving: Arriving };

/** A dinner once its place is picked, until it's over and rated. */
export default function DinnerView({ dinner, arriving }: Props) {
  const router = useRouter();
  const { id: dinnerId, userId, stage, place, paths, card, booking, ratings } = dinner;
  const { moment } = stage;
  const { busy, save } = useSave();
  const cardRef = useRef<HTMLDivElement>(null);

  const off = moment === "cancelled";
  const over = moment === "rate" || moment === "missed" || moment === "rated" || moment === "closed";
  const canAnswer = !off && !over && moment !== "passed";

  const [sheet, setSheet] = useState<"booking" | "calendar" | "beli" | null>(arriving.calendar && dinner.event && canAnswer ? "calendar" : null);
  const [asking, setAsking] = useState(arriving.cant);
  const [changing, setChanging] = useState(arriving.stars !== null);
  const rating = ratings.canRate && (moment === "rate" || changing);
  const [answers, setAnswers] = useState<RatingAnswers>({ ...(ratings.mine ?? { overall: 0 }), ...(arriving.stars ? { overall: arriving.stars } : {}) });

  // Refreshing, or coming back to this page later, shouldn't open the same thing again
  useEffect(() => {
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  // ── My answer: shows at once, and quick taps save one after another ──
  const [guests, showMine] = useOptimistic(dinner.guests, (current, mine: Partial<Guest>) =>
    current.map((guest) => (guest.id === userId ? { ...guest, ...mine } : guest))
  );
  const lastSave = useRef<Promise<unknown>>(Promise.resolve());
  const answer = (status: "going" | "not_going", plusOnes?: number) => {
    setAsking(false);
    startTransition(async () => {
      showMine({ answer: status, ...(plusOnes !== undefined ? { plusOnes } : status === "not_going" ? { plusOnes: 0 } : {}) });
      const saving = lastSave.current.then(() => rsvpDinner({ dinnerId, status, plus_ones: plusOnes })).catch(() => ({ error: "That wasn't saved. Check your connection and try again." }));
      lastSave.current = saving;
      const { error } = await saving;
      if (error) toast.error(error);
      startTransition(() => router.refresh());
    });
  };

  const me = guests.find((guest) => guest.id === userId);
  const going = guests.filter((guest) => guest.answer === "going");
  const coming = going.reduce((sum, guest) => sum + 1 + guest.plusOnes, 0);
  // Whoever books is counted, even before they've answered
  const seats = Math.max(1, coming + (me?.answer ? 0 : 1));
  const asks = canAnswer && (asking || !me?.answer);

  const color = off ? CANCELLED : card.color;
  const c = clubColors(color);
  const address = shortAddress(place?.address ?? null);
  const about = place && placeDetails(place);

  const heading = rating && moment !== "rate" ? "How was it?" : stage.heading;
  const tableLine = dinner.time && (booking?.seats ? `${dinner.time}, table for ${booking.seats}` : dinner.time);

  const share = () => shareLink({
    title: card.name, text: `Dinner${dinner.day ? ` is ${dinner.day}` : ""}${place ? ` at ${place.name}` : ""}. Are you in?`, url: dinner.shareUrl!,
  });
  // A one-off fills up from its link, so that comes first for its host
  const shareFirst = dinner.canCloseList && !!dinner.shareUrl && moment === "booked";

  const facesWords = () => {
    if (over) return coming === 1 ? "1 person went" : `${coming} people went`;
    if (me?.answer === "not_going") return "You said no";
    const others = coming - 1;
    return others === 0 ? "Just you so far" : `You and ${others} ${others === 1 ? "other" : "others"}`;
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title={dinner.title} back={paths.back}>
        {paths.edit && <Link href={paths.edit} className={barButton}>Edit</Link>}
      </TopBar>

      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
        <div ref={cardRef} className="flex flex-col gap-4 scroll-mt-4">
          <h2 aria-live="polite" className="font-sans font-extrabold text-[28px] leading-tight">{heading}</h2>
          <ClubCard name={card.name} emoji={card.emoji} city={card.about} color={color} seal={off ? undefined : "Decided"}>
            {off ? (
              <div className="border-t-2 border-dotted pt-4" style={{ borderColor: c.smallText }}>
                <p className="font-sans font-extrabold text-[21px] leading-tight">Dinner is off</p>
                {(dinner.day || place) && (
                  <p className="mt-1 [overflow-wrap:anywhere]">It was going to be{dinner.day && ` ${dinner.day}`}{place && ` at ${place.name}`}.</p>
                )}
              </div>
            ) : (
              <>
                {dinner.day && (
                  <CardNight
                    color={color}
                    label={over || moment === "passed" ? "Dinner was on" : "Dinner on"}
                    when={dinner.day}
                    where={tableLine && <span className="text-[17px]">{tableLine}</span>}
                  />
                )}
                {place && (
                  <div>
                    <p className="text-sm" style={{ color: c.smallText }}>at</p>
                    <p className="font-sans font-extrabold text-[21px] leading-tight [overflow-wrap:anywhere]">{place.name}</p>
                    {address && <p className="mt-1 text-[15px] [overflow-wrap:anywhere]" style={{ color: c.smallText }}>{address}</p>}
                    {about && <p className="text-[15px]" style={{ color: c.smallText }}>{about}</p>}
                    <div className="flex flex-wrap gap-x-5 mt-1 -mb-2">
                      <PlaceLinks place={place} className="" />
                      <button type="button" onClick={() => setSheet("beli")} className="inline-flex items-center min-h-[44px] text-[15px] underline underline-offset-4">
                        {place.beli_url ? "Change Beli link" : "Add a Beli link"}
                      </button>
                    </div>
                  </div>
                )}
                {asks && (
                  <div className="land flex flex-col gap-2">
                    <p className="font-bold">{arriving.cant && asking && me?.answer !== "not_going" ? "Can't make it? Tap No." : "Are you coming?"}</p>
                    <div className="grid grid-cols-2 gap-2">
                      {([["going", "Yes"], ["not_going", "No"]] as const).map(([value, label]) => (
                        <button key={value} type="button" aria-pressed={me?.answer === value} onClick={() => answer(value)} className="min-h-[48px] rounded-xl bg-white text-ink font-bold hover:bg-snow transition-colors">
                          {label}{me?.answer === value && " (now)"}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {!asks && (over ? coming > 0 : canAnswer) && (
                  <CardFaces color={color} names={going.map((guest) => (guest.id === userId ? "You" : guest.name))}>{facesWords()}</CardFaces>
                )}
              </>
            )}
          </ClubCard>
        </div>

        <div className="flex flex-col gap-7 pt-1 empty:hidden">
          {dinner.table && <TableSection dinner={dinner} seats={seats} onGotTable={() => setSheet("booking")} />}

          {moment === "passed" && (
            <p className="text-ink-muted">
              {!dinner.isHost ? "You can rate it once a host says you've had it."
                : place ? "Did it happen? Everyone who didn't say no gets an email asking how it was."
                : <>Say where you went first, so people can rate it. <Link href={paths.edit ?? paths.back} className={textLink}>Add the place</Link></>}
            </p>
          )}

          {booking && !over && (
            <section>
              <h2 className={sectionHeading}>The booking</h2>
              {booking.problem && <p className="mt-2 rounded-xl bg-snow px-4 py-3 font-semibold">{booking.problem} Tell the restaurant, then change it here.</p>}
              <dl>
                {[["Booked by", booking.by ?? "Someone"], ["Booked with", platformName(booking.platform) ?? "Not added"], ["Confirmation", booking.confirmation ?? "Not added"]].map(([term, value]) => (
                  <div key={term} className="flex items-center justify-between gap-4 min-h-[48px] border-b border-black/8">
                    <dt className="text-ink-muted">{term}</dt>
                    <dd className="min-w-0 font-bold text-right [overflow-wrap:anywhere]">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="flex flex-wrap gap-x-6">
                {booking.canChange && moment !== "passed" && <button type="button" onClick={() => setSheet("booking")} className={textLink}>Change the booking</button>}
                {place?.phone && <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className={textLink}>Call the restaurant</a>}
              </div>
            </section>
          )}

          {rating && (
            <>
              {ratings.count > 0 && !ratings.mine && <p className="text-ink-muted -mb-3">{ratings.count === 1 ? "1 person has rated it." : `${ratings.count} people have rated it.`}</p>}
              <RatingForm answers={answers} onChange={setAnswers} />
              {moment !== "rate" && <button type="button" onClick={() => { setChanging(false); setAnswers(ratings.mine ?? { overall: 0 }); }} className={`${textLink} self-start`}>Never mind</button>}
            </>
          )}
          {!rating && moment === "missed" && (
            <div>
              <p className="text-ink-muted">You said you couldn&apos;t make it, so there&apos;s nothing to rate.</p>
              <button type="button" onClick={() => setChanging(true)} className={textLink}>I was there after all</button>
            </div>
          )}
          {!rating && ratings.results && (
            <RatingSummary results={ratings.results} nameOf={(id) => (id === userId ? "You" : dinner.guests.find((guest) => guest.id === id)?.name ?? "Someone")}>
              <div className="flex flex-wrap gap-x-6">
                {moment === "rated" && <button type="button" onClick={() => setChanging(true)} className={textLink}>Change my rating</button>}
              </div>
            </RatingSummary>
          )}

          {!off && !over && (
            <ComingList
              guests={guests}
              userId={userId}
              guestsEach={dinner.guestsEach}
              onPlusOnes={canAnswer ? (plusOnes) => answer("going", plusOnes) : undefined}
              onChangeAnswer={canAnswer ? () => { setAsking(true); cardRef.current?.scrollIntoView({ behavior: "smooth" }); } : undefined}
            />
          )}

          {dinner.canCloseList && canAnswer && coming > 0 && (
            <CloseList coming={coming} busy={busy} onClose={() => save(() => closeGuestList({ dinnerId }), "The guest list is closed.")} />
          )}

          <Notes dinnerId={dinnerId} userId={userId} notes={dinner.notes} open={!off && !over} />

          {canAnswer && (
            <div className="flex flex-wrap gap-x-6">
              {dinner.shareUrl && !shareFirst && <button type="button" onClick={share} className={textLink}>Share this dinner</button>}
              {dinner.event && (stage.button !== "calendar" || shareFirst) && <button type="button" onClick={() => setSheet("calendar")} className={textLink}>Add to my calendar</button>}
            </div>
          )}
        </div>
      </div>

      {mainAction()}

      {sheet === "booking" && place && <BookingSheet dinner={{ ...dinner, coming }} seats={seats} onClose={() => setSheet(null)} />}
      {sheet === "calendar" && dinner.event && <CalendarSheet event={dinner.event} onClose={() => setSheet(null)} />}
      {sheet === "beli" && place && <BeliLinkSheet place={place} onClose={() => setSheet(null)} />}
    </main>
  );

  /** The one main button, at the bottom of the screen */
  function mainAction() {
    if (rating) {
      return (
        <BottomBar>
          <button type="button" disabled={busy || !answers.overall} onClick={() => save(() => saveRating({ dinnerId, answers }), () => setChanging(false))} className={mainButton}>
            {busy ? "Saving…" : "Save my rating"}
          </button>
        </BottomBar>
      );
    }
    const press = (words: string, onClick: () => void) => (
      <BottomBar><button type="button" disabled={busy} onClick={onClick} className={mainButton}>{busy ? "Saving…" : words}</button></BottomBar>
    );
    if (shareFirst) return press("Share the link", share);
    switch (stage.button) {
      case "book": return press("I'll book the table", () => save(() => startBooking({ dinnerId })));
      case "got-table": return press(moment === "waiting" ? "We got a table" : "I got a table", () => setSheet("booking"));
      case "calendar": return press("Add to my calendar", () => setSheet("calendar"));
      case "finish": return press("We had this dinner", () => save(() => markCompleted({ dinnerId })));
      case "directions": return place && <BottomBar><a href={directionsUrl(place.name, place.place_id)} target="_blank" rel="noopener noreferrer" className={mainButton}>Get directions</a></BottomBar>;
      case "plan": return <BottomBar><Link href={paths.plan} className={mainButton}>{off ? "Plan another dinner" : "Plan the next one"}</Link></BottomBar>;
      default: return null;
    }
  }
}

/** Optional: a one-off works fine with its list open. */
function CloseList({ coming, busy, onClose }: { coming: number; busy: boolean; onClose: () => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={`${textLink} self-start`}>Close the guest list</button>;
  return (
    <Confirm
      question={`Close it at ${coming === 1 ? "1 person" : `${coming} people`}? Nobody new can join after this. Everyone who's coming gets an email.`}
      yes="Yes, close it" no="Keep it open" busy={busy} onYes={onClose} onNo={() => setAsking(false)}
    />
  );
}
