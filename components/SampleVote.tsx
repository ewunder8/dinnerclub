"use client";

import { useEffect, useRef, useState } from "react";
import ClubCard, { CardFaces, CardNight } from "@/components/ClubCard";

const PLACES = ["Slow Hand Pizza", "Corner Slice", "Casa Nopal"];

/** The home page's made-up club: visitors cast the deciding vote, and the card fills in. Nothing is saved. */
export default function SampleVote() {
  const [pick, setPick] = useState<string | null>(null);
  const firstPlace = useRef<HTMLButtonElement>(null);
  const result = useRef<HTMLDivElement>(null);
  const started = useRef(false);

  // The button they tapped is gone, so the keyboard needs somewhere to be
  useEffect(() => {
    if (started.current) (pick ? result : firstPlace).current?.focus({ preventScroll: true });
  }, [pick]);
  const choose = (place: string | null) => { started.current = true; setPick(place); };

  return (
    <section aria-label="Try it with a made-up club">
      <ClubCard name="Pizza Club" emoji="🍕" city="You, Maya, Jordan and Sam" color="gold" heading="p" seal={pick ? "Decided" : undefined}>
        {/* With the seal's extra room, the card is as tall before the vote as after it, so the page doesn't jump */}
        <div className={pick ? "min-h-[236px]" : "min-h-[256px]"}>
          {pick ? (
            <div ref={result} tabIndex={-1} className="land flex flex-col gap-4 focus:outline-none">
              <CardNight color="gold" when="Friday, 7:30 PM" where={<>at <span className="block font-sans font-extrabold text-[21px] leading-tight">{pick}</span></>} />
              <CardFaces color="gold" names={["You", "Maya", "Jordan", "Sam"]}>All 4 are in</CardFaces>
              <button type="button" onClick={() => choose(null)} className="self-start min-h-[44px] font-bold underline underline-offset-4">Vote again</button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p id="tie" className="text-[17px] font-bold">It&apos;s a tie. You decide.</p>
              {PLACES.map((place, i) => (
                <button key={place} ref={i === 0 ? firstPlace : undefined} type="button" onClick={() => choose(place)} aria-describedby="tie" className="min-h-[52px] rounded-xl bg-white text-ink px-4 flex items-center justify-between gap-3 font-bold text-left hover:bg-snow transition-colors">
                  {place} <span className="text-[15px] font-semibold shrink-0">1 vote</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </ClubCard>
      <p className="mt-3 pr-24 text-[15px] text-white/80">Made up. Nothing is saved.</p>
    </section>
  );
}
