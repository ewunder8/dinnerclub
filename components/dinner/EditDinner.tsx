"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { addCohost, cancelDinner, changeDinner, markCompleted, removeCohost, removeRsvp, saveDinnerExtras } from "@/app/clubs/[id]/dinners/[dinnerId]/actions";
import Confirm from "@/components/Confirm";
import EmojiGrid from "@/components/EmojiGrid";
import NightPicker from "@/components/NightPicker";
import PlaceFinder from "@/components/PlaceFinder";
import Sheet from "@/components/Sheet";
import Stepper from "@/components/Stepper";
import Switch from "@/components/Switch";
import TimePicker from "@/components/TimePicker";
import TopBar from "@/components/TopBar";
import { field, mainButton, rowButton, sectionHeading, textLink } from "@/components/styles";
import type { DinnerChange } from "@/lib/dinner-changes";
import { formatNight } from "@/lib/nights";
import { placeLine, type Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { formatClock } from "@/lib/timezone";
import { useSave } from "@/lib/use-save";
import CohostSheet from "./CohostSheet";
import { cn } from "@/lib/utils";

type Person = { id: string; name: string };

export type EditDinnerProps = {
  dinnerId: string;
  path: string;
  isClub: boolean;
  /** A club owner who isn't hosting only sees Cancel */
  isHost: boolean;
  canCancel: boolean;
  /** Once the day has come, with a place to rate */
  canFinish: boolean;
  title: string;
  emoji: string | null;
  night: string | null;
  /** null for a club's night without a table */
  time: string | null;
  today: string;
  place: Place | null;
  /** What may still move. The night waits while it's being picked, and so does the place */
  moves: { night: boolean; place: boolean };
  /** A club's table: it has to be changed with the restaurant too */
  booked: boolean;
  /** How many people hear about a change */
  emails: number;
  /** To start from when picking another place */
  ideas: Place[];
  city: string | null;
  guests: { on: boolean; most: number };
  /** Only for whoever made a club dinner */
  cohosts: { people: Person[]; ids: string[] } | null;
  /** People who've answered, apart from you */
  answered: Person[];
};

/** Everything a host can change, one thing at a time. */
export default function EditDinner(props: EditDinnerProps) {
  const { dinnerId, path, isClub, isHost, canCancel, canFinish, title, emoji, night, time, place, moves, guests, cohosts, answered } = props;
  const router = useRouter();
  const { busy, save } = useSave();
  const [sheet, setSheet] = useState<"name" | "emoji" | "night" | "place" | "cohosts" | "people" | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const close = () => setSheet(null);

  const rename = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = String(new FormData(e.currentTarget).get("title") ?? "").trim();
    if (next) save(() => saveDinnerExtras({ dinnerId, title: next }), close);
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Edit this dinner" back={path} />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-3 pb-10 flex flex-col gap-5">
        {isHost && (
          <div className="flex flex-col">
            <Row label="Name" value={title} onChange={() => setSheet("name")} />
            {!isClub && <Row label="Emoji" value={emoji ?? "🍽️"} onChange={() => setSheet("emoji")} />}
            {moves.night && (
              <Row label="Night" value={night ? [formatNight(night), time && formatClock(time)].filter(Boolean).join(", ") : "Not picked yet"} onChange={() => setSheet("night")} />
            )}
            {moves.place && <Row label="Place" value={place?.name ?? "Not picked yet"} onChange={() => setSheet("place")} />}
            <div className="border-b border-black/8">
              <Switch
                label="Let people bring guests"
                hint={guests.on ? `Up to ${guests.most} each` : undefined}
                on={guests.on}
                busy={busy}
                onChange={(on) => save(() => saveDinnerExtras({ dinnerId, plusOnes: on }))}
              />
              {guests.on && (
                <div className="land flex items-center justify-between gap-3 pb-3">
                  <span className="text-ink-muted">Most guests each</span>
                  <Stepper value={guests.most} min={1} max={10} one="guest each" onChange={(most) => !busy && save(() => saveDinnerExtras({ dinnerId, plusOnesMax: most }))} />
                </div>
              )}
            </div>
            {cohosts && cohosts.people.length > 0 && (
              <Row
                label="Cohosts"
                value={cohosts.people.filter(({ id }) => cohosts.ids.includes(id)).map(({ name }) => name).join(", ") || "Nobody yet"}
                onChange={() => setSheet("cohosts")}
              />
            )}
            {answered.length > 0 && <Row label="People" value={`${answered.length} ${answered.length === 1 ? "answer" : "answers"} besides yours`} action="Take off" onChange={() => setSheet("people")} />}
          </div>
        )}

        {isHost && canFinish && (
          <section className="rounded-2xl bg-snow p-4 flex flex-col gap-3">
            <p>Already been? Everyone who didn&apos;t say no gets an email asking how it was.</p>
            <button type="button" disabled={busy} onClick={() => save(() => markCompleted({ dinnerId }), () => router.push(path))} className={mainButton}>We had this dinner</button>
          </section>
        )}

        {canCancel && (cancelling ? (
          <Confirm
            question="Cancel it for everyone? They'll each get an email."
            yes="Yes, cancel it"
            busy={busy}
            onYes={() => save(() => cancelDinner({ dinnerId }), () => router.push(path))}
            onNo={() => setCancelling(false)}
          />
        ) : (
          <button type="button" onClick={() => setCancelling(true)} className={cn(textLink, "self-start text-red-700 hover:text-red-700")}>Cancel the dinner</button>
        ))}
      </div>

      {sheet === "name" && (
        <Sheet title="Name the dinner" onClose={close}>
          <form onSubmit={rename} className="flex flex-col gap-3">
            <input name="title" aria-label="Dinner name" defaultValue={title} maxLength={60} required autoFocus className={field} />
            <button type="submit" disabled={busy} className={mainButton}>{busy ? "Saving…" : "Save name"}</button>
          </form>
        </Sheet>
      )}
      {sheet === "emoji" && (
        <Sheet title="Pick an emoji" onClose={close}>
          <EmojiGrid value={emoji ?? ""} onPick={(next) => save(() => saveDinnerExtras({ dinnerId, emoji: next }), close)} />
        </Sheet>
      )}
      {sheet === "night" && <NightSheet {...props} onClose={close} />}
      {sheet === "place" && <PlaceSheet {...props} onClose={close} />}
      {sheet === "cohosts" && cohosts && (
        <CohostSheet people={cohosts.people} cohostIds={cohosts.ids} busy={busy} onClose={close} onToggle={(userId, on) => save(() => (on ? removeCohost : addCohost)({ dinnerId, userId }))} />
      )}
      {sheet === "people" && (
        <Sheet title="Take someone off" onClose={close}>
          <p className="text-ink-muted">{isClub ? "Their answer goes. They can answer again." : "Their answer goes. They'll need the link to see the dinner again."}</p>
          <ul>
            {answered.map(({ id, name }) => (
              <li key={id} className="flex items-center gap-3 min-h-[60px] border-b border-black/8">
                <span className="flex-1 min-w-0 font-semibold [overflow-wrap:anywhere]">{name}</span>
                <button type="button" disabled={busy} aria-label={`Take ${name} off`} onClick={() => save(() => removeRsvp({ dinnerId, targetUserId: id }), answered.length === 1 ? close : undefined)} className={`${rowButton} min-h-[44px] hover:bg-snow transition-colors disabled:opacity-40`}>
                  Take off
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      )}
    </main>
  );
}

function Row({ label, value, action = "Change", onChange }: { label: string; value: string; action?: string; onChange: () => void }) {
  return (
    <button type="button" onClick={onChange} className="w-full min-h-[68px] py-2.5 flex items-center gap-4 border-b border-black/8 text-left hover:bg-snow transition-colors">
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
        <span className="block text-[15px] text-ink-muted">{label}</span>
        <span className="block font-bold">{value}</span>
      </span>
      <span className={rowButton}>{action}</span>
    </button>
  );
}

/** Who hears about a change, before it's made */
function ChangeFooter({ emails, booked, busy, disabled, words, onSave }: { emails: number; booked: boolean; busy: boolean; disabled: boolean; words: string; onSave: () => void }) {
  const notes: ReactNode[] = [
    emails > 0 && `${emails} ${emails === 1 ? "person" : "people"} will get an email about the change.`,
    booked && "Change it with the restaurant too. We can't do that for you.",
  ].filter(Boolean);
  return (
    <>
      {notes.length > 0 && <p className="text-[15px] text-ink-muted">{notes.join(" ")}</p>}
      <button type="button" disabled={busy || disabled} onClick={onSave} className={`${mainButton} [overflow-wrap:anywhere]`}>{busy ? "Saving…" : words}</button>
    </>
  );
}

function NightSheet({ dinnerId, night: savedNight, time: savedTime, isClub, today, emails, booked, onClose }: EditDinnerProps & { onClose: () => void }) {
  const { busy, save } = useSave();
  const [night, setNight] = useState(savedNight);
  const [time, setTime] = useState(savedTime ?? "");
  const hasTime = !isClub || savedTime !== null;
  const same = night === savedNight && time === (savedTime ?? "");

  const move = () => {
    const change: DinnerChange = { night: night ?? undefined, ...(hasTime ? { time } : {}) };
    save(() => changeDinner({ dinnerId, ...change }), onClose);
  };

  return (
    <Sheet
      title="Change the night"
      onClose={onClose}
      footer={<ChangeFooter emails={emails} booked={booked} busy={busy} disabled={same || !night || (hasTime && !time)} words={!night || same ? (hasTime ? "Pick another night or time" : "Pick another night") : `Move it to ${night === savedNight ? formatClock(time) : formatNight(night)}`} onSave={move} />}
    >
      <NightPicker nights={night ? [night] : []} onChange={([next]) => setNight(next)} today={today} max={1} title="Which night?" />
      {hasTime && <TimePicker label="What time?" value={time} onChange={setTime} />}
    </Sheet>
  );
}

function PlaceSheet({ dinnerId, place: savedPlace, ideas, city, emails, booked, onClose }: EditDinnerProps & { onClose: () => void }) {
  const { busy, save } = useSave();
  const [place, setPlace] = useState<Place | null>(null);

  if (!place) {
    return (
      <Sheet title="Change the place" tall onClose={onClose}>
        <PlaceFinder wishlist={ideas} ideasFrom="Places to start from" city={city} tagFor={(found) => (found.place_id === savedPlace?.place_id ? "On the list" : "Choose")} onPick={setPlace} />
      </Sheet>
    );
  }
  const move = async () => {
    const { error } = await saveRestaurant(createClient(), place);
    return error ? { error: "That wasn't saved. Try again." } : changeDinner({ dinnerId, placeId: place.place_id });
  };
  return (
    <Sheet
      title={place.name}
      tall
      onClose={onClose}
      onBack={() => setPlace(null)}
      footer={<ChangeFooter emails={emails} booked={booked} busy={busy} disabled={false} words={`Move it to ${place.name}`} onSave={() => save(move, onClose)} />}
    >
      <p className="text-ink-muted -mt-2">{placeLine(place)}</p>
      {savedPlace && <h3 className={sectionHeading}>Instead of {savedPlace.name}</h3>}
    </Sheet>
  );
}
