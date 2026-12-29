"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BottomBar from "@/components/BottomBar";
import { CardShell } from "@/components/ClubCard";
import EmojiGrid from "@/components/EmojiGrid";
import NightPicker from "@/components/NightPicker";
import PlaceFinder from "@/components/PlaceFinder";
import StepHeading from "@/components/StepHeading";
import TimePicker from "@/components/TimePicker";
import TopBar from "@/components/TopBar";
import { field, mainButton, textLink } from "@/components/styles";
import { clubColors } from "@/lib/club-colors";
import { formatNight, todayIn } from "@/lib/nights";
import { DEFAULT_DINNER_EMOJI, MAX_DINNER_NAME } from "@/lib/one-off-draft";
import { BELI_PROBLEM, cleanBeliUrl } from "@/lib/place-links";
import type { Place } from "@/lib/place-text";
import { saveRestaurant } from "@/lib/restaurant-cache";
import { createClient } from "@/lib/supabase/client";
import { browserTimeZone, formatClock } from "@/lib/timezone";
import { useSteps } from "@/lib/use-steps";
import { cn } from "@/lib/utils";
import { createOneOff } from "./actions";

/** The occasion, the night, the place. The card on top only ever shows what's been decided. */
export default function OneOffForm({ city, serverToday }: { city: string | null; serverToday: string }) {
  const router = useRouter();
  const [today, setToday] = useState(serverToday);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState(DEFAULT_DINNER_EMOJI);
  const [night, setNight] = useState("");
  const [time, setTime] = useState("");
  const [place, setPlace] = useState<Place | null>(null);
  const [withBeli, setWithBeli] = useState(false);
  const [beli, setBeli] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasNight = night !== "" && time !== "";
  const { step, goTo } = useSteps(hasNight ? 3 : 2);
  useEffect(() => setToday(todayIn(browserTimeZone())), []);

  const create = async () => {
    const beliUrl = beli.trim() ? cleanBeliUrl(beli) : null;
    if (beli.trim() && !beliUrl) {
      setError(BELI_PROBLEM);
      return;
    }
    setSaving(true);
    setError(null);
    const save = async () => {
      if ((await saveRestaurant(createClient(), place!, beliUrl)).error) return { error: "Your dinner wasn't saved. Try again." };
      return createOneOff({ name, emoji, night, time, timeZone: browserTimeZone(), placeId: place!.place_id });
    };
    const result = await save().catch(() => ({ error: "Your dinner wasn't saved. Check your connection, then try again." }));
    if ("error" in result) {
      setError(result.error);
      setSaving(false);
      return;
    }
    // Replace, so Back doesn't return to a dinner that's already made
    router.replace(`/dinners/${result.dinnerId}/sent`);
  };

  const next = [
    { words: "Next: the night", ready: true, go: () => goTo(2) },
    { words: hasNight ? "Next: the place" : night ? "Pick a time" : "Pick a night", ready: hasNight, go: () => goTo(3) },
    { words: saving ? "Making it…" : place ? "Make the invite" : "Pick a place", ready: !!place && !saving, go: create },
  ][step - 1];

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="One dinner" back={step === 1 ? "/dashboard" : () => window.history.back()} />
      <form onSubmit={(e) => { e.preventDefault(); if (next.ready) next.go(); }} className="flex-1 flex flex-col">
        <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
          <DraftCard name={name} emoji={emoji} night={night} time={time} place={place?.name ?? null} step={step} goTo={goTo} />

          {step === 1 && (
            <section className="flex flex-col gap-4">
              <StepHeading step={step}><label htmlFor="occasion">What&apos;s the occasion?</label></StepHeading>
              <input id="occasion" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_DINNER_NAME} placeholder="Skip this if there isn't one" autoComplete="off" className={field} />
              <EmojiGrid value={emoji} onPick={setEmoji} />
            </section>
          )}
          {step === 2 && (
            <>
              <StepHeading key={step} step={step} className="sr-only">The night</StepHeading>
              <NightPicker nights={night ? [night] : []} onChange={([day]) => setNight(day ?? "")} today={today} max={1} title="Which night?" />
              {night && <div className="land"><TimePicker label="What time?" value={time} onChange={setTime} /></div>}
            </>
          )}
          {step === 3 && (
            <section className="flex flex-col gap-3">
              <StepHeading key={step} step={step}>Which place?</StepHeading>
              <PlaceFinder wishlist={place ? [place] : []} ideasFrom="Your pick" city={city} tagFor={(found) => (found.place_id === place?.place_id ? "Added" : "Choose")} onPick={setPlace} />
              {place && (withBeli ? (
                <label className="land flex flex-col gap-2 font-bold">
                  Beli link
                  <input value={beli} onChange={(e) => setBeli(e.target.value)} inputMode="url" autoFocus placeholder="Paste it from Beli's Share button" className={`${field} font-normal`} />
                </label>
              ) : (
                <button type="button" onClick={() => setWithBeli(true)} className={cn(textLink, "self-start")}>Add a Beli link</button>
              ))}
            </section>
          )}
        </div>
        <BottomBar>
          {error && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
          <button type="submit" disabled={!next.ready} className={mainButton}>{next.words}</button>
        </BottomBar>
      </form>
    </main>
  );
}

type DraftProps = { name: string; emoji: string; night: string; time: string; place: string | null; step: number; goTo: (step: number) => void };

/** Tap anything on it to go back and change it. */
function DraftCard({ name, emoji, night, time, place, step, goTo }: DraftProps) {
  const c = clubColors("gold");
  const part = (to: number) => ({ type: "button" as const, disabled: step === to, onClick: () => goTo(to) });
  const small = { color: c.smallText };
  const big = "block font-sans font-extrabold leading-tight [overflow-wrap:anywhere]";
  const tap = "text-left rounded-lg focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-4 focus-visible:outline-current";

  return (
    <section aria-label="Your card">
      <CardShell color="gold">
        <div className="flex items-center gap-3.5">
          <button {...part(1)} aria-label={`Emoji ${emoji}. Change it`} className="w-[52px] h-[52px] rounded-full flex items-center justify-center text-[28px] leading-none shrink-0" style={{ background: c.circle }}>{emoji}</button>
          <button {...part(1)} className={`${tap} min-w-0`}>
            <span className={`${big} text-[22px]`}>{name.trim() || "Your dinner"}</span>
            <span className="block text-sm mt-0.5" style={small}>Hosted by you</span>
          </button>
        </div>
        {night && (
          <button {...part(2)} className={`${tap} land border-t-2 border-dotted rounded-none pt-4`} style={{ borderColor: c.smallText }}>
            <span className="block text-sm" style={small}>Dinner on</span>
            <span className={`${big} text-[21px] mt-1`}>{formatNight(night)}</span>
            {time && <span className="block font-semibold mt-1">{formatClock(time)}</span>}
          </button>
        )}
        {place && (
          <button {...part(3)} className={`${tap} land -mt-2`}>
            <span className="block text-sm" style={small}>at</span>
            <span className={`${big} text-[21px] mt-0.5`}>{place}</span>
          </button>
        )}
      </CardShell>
    </section>
  );
}
