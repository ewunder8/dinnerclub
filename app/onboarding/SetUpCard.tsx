"use client";

import { useState } from "react";
import BottomBar from "@/components/BottomBar";
import FacePicker, { useFacePreview, type Face } from "@/components/FacePicker";
import LogoBar from "@/components/LogoBar";
import PlaceCard from "@/components/PlaceCard";
import StepHeading from "@/components/StepHeading";
import { chip, field, mainButton } from "@/components/styles";
import { SUGGESTED_CITIES } from "@/lib/cities";
import { uploadPhoto } from "@/lib/photo";
import { MAX_CITY, MAX_NAME, setupStep } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import { useSteps } from "@/lib/use-steps";
import { saveNewCard } from "./actions";

const CITIES_TO_TAP = ["Chicago", "New York", "Los Angeles", "Austin", "Seattle", "Boston"];
const question = "font-sans text-[28px] font-extrabold leading-[1.12]";

type Props = { userId: string; googleName: string; googlePhoto: string | null; next: string };

/** Name, city, face, one at a time. Each answer lands on the card, and nothing is saved until the end. */
export default function SetUpCard({ userId, googleName, googlePhoto, next }: Props) {
  const [name, setName] = useState(googleName);
  const [city, setCity] = useState("");
  const [face, setFace] = useState<Face>(googlePhoto);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = useFacePreview(face);

  const last = setupStep({ name, city });
  const { step, goTo } = useSteps(last);

  const finish = async () => {
    setSaving(true);
    setError(null);
    const save = async () => {
      if (!(face instanceof File)) return saveNewCard({ name, city, face });
      const photo = await uploadPhoto(createClient(), userId, face);
      return "error" in photo ? photo : saveNewCard({ name, city, face: photo.url });
    };
    const { error } = await save().catch(() => ({ error: "Your card wasn't saved. Check your connection, then try again." }));
    // A full load, because some addresses join a club or save an answer when they open. Replaces, so Back doesn't return here
    if (!error) return window.location.replace(next);
    setError(error);
    setSaving(false);
  };

  const button = [
    { words: "Next", ready: last > 1, go: () => goTo(2) },
    { words: "Next", ready: last > 2, go: () => goTo(3) },
    { words: saving ? "Setting your place…" : "Let's eat", ready: !saving, go: finish },
  ][step - 1];

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <LogoBar back={step > 1 ? () => window.history.back() : undefined} />
      <form onSubmit={(e) => { e.preventDefault(); if (button.ready) button.go(); }} className="flex-1 flex flex-col">
        <div className="flex-1 w-full max-w-md mx-auto px-5 pt-6 pb-8 flex flex-col gap-6">
          <h1 className="sr-only">Your place card</h1>
          <PlaceCard name={name.trim()} city={city.trim()} avatarUrl={preview} heading="p">
            {/* Room for what's still missing, so the page doesn't jump while they type */}
            {!name.trim() && <span className="h-[34px]" />}
            {!city.trim() && <span className="h-6" />}
          </PlaceCard>

          {step === 1 && (
            <section className="flex flex-col gap-4">
              <StepHeading step={step} className={question}><label htmlFor="name">What should we call you?</label></StepHeading>
              <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME} placeholder="Alex" autoComplete="name" className={field} />
            </section>
          )}
          {step === 2 && (
            <section className="flex flex-col gap-4">
              <StepHeading key={step} step={step} className={question}><label htmlFor="city">Where do you eat?</label></StepHeading>
              <div role="group" aria-label="Cities" className="flex flex-wrap gap-2">
                {CITIES_TO_TAP.map((known) => (
                  <button key={known} type="button" aria-pressed={city === known} onClick={() => setCity(known)} className={chip(city === known)}>{known}</button>
                ))}
              </div>
              <input id="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={MAX_CITY} placeholder="Or type another city" autoComplete="address-level2" list="cities" className={field} />
              <datalist id="cities">{SUGGESTED_CITIES.map((known) => <option key={known} value={known} />)}</datalist>
            </section>
          )}
          {step === 3 && (
            <section className="flex flex-col gap-4">
              <StepHeading key={step} step={step} className={question}>Last thing: your face</StepHeading>
              <p className="text-ink-muted -mt-2">You can skip this.</p>
              <FacePicker face={face} onChange={setFace} googlePhoto={googlePhoto} />
            </section>
          )}
        </div>
        <BottomBar>
          {error && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
          <button type="submit" disabled={!button.ready} className={mainButton}>{button.words}</button>
        </BottomBar>
      </form>
    </main>
  );
}
