"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import BottomBar from "@/components/BottomBar";
import Confirm from "@/components/Confirm";
import FacePicker, { useFacePreview, type Face } from "@/components/FacePicker";
import PlaceCard from "@/components/PlaceCard";
import Switch from "@/components/Switch";
import TopBar from "@/components/TopBar";
import { chip, field, mainButton } from "@/components/styles";
import { SUGGESTED_CITIES } from "@/lib/cities";
import { uploadPhoto } from "@/lib/photo";
import { beliName, FOOD_NEEDS, MAX_CITY, MAX_NAME, type ProfileFields } from "@/lib/profile";
import { createClient } from "@/lib/supabase/client";
import { useUnsaved } from "@/lib/use-unsaved";
import { saveProfile } from "../actions";

const HOME = "/profile";

export default function EditProfile({ userId, now }: { userId: string; now: ProfileFields }) {
  const router = useRouter();
  const [me, setMe] = useState(now);
  const [face, setFace] = useState<Face>(now.avatarUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const preview = useFacePreview(face);
  const changed = face !== now.avatarUrl || JSON.stringify(me) !== JSON.stringify(now);
  const { asking, stay, leave, tryToLeave } = useUnsaved(changed);
  const set = (change: Partial<ProfileFields>) => setMe({ ...me, ...change });

  // "Change my city" on the news page comes straight here
  useEffect(() => { if (window.location.hash === "#city") document.getElementById("city")?.focus(); }, []);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !me.name.trim()) return;
    setBusy(true);
    setError(null);
    const run = async () => {
      if (!(face instanceof File)) return saveProfile({ ...me, avatarUrl: face });
      const photo = await uploadPhoto(createClient(), userId, face);
      return "error" in photo ? photo : saveProfile({ ...me, avatarUrl: photo.url });
    };
    const result: { error?: string } = await run().catch(() => ({ error: "Your changes weren't saved. Check your connection and try again." }));
    if (result.error) {
      setError(result.error);
      setBusy(false);
      return;
    }
    toast.success("Saved.");
    leave(HOME);
    router.refresh();
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Edit your card" back={() => tryToLeave(HOME)} />
      <form onSubmit={save} className="flex-1 flex flex-col">
        <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
          <PlaceCard name={me.name.trim() || "Your name"} avatarUrl={preview} city={me.city.trim()} />
          <FacePicker face={face} onChange={setFace} />
          <Field label="Name" value={me.name} onChange={(name) => set({ name })} max={MAX_NAME} autoComplete="name" />
          <Field id="city" label="City" value={me.city} onChange={(city) => set({ city })} max={MAX_CITY} list="cities" />
          <datalist id="cities">{SUGGESTED_CITIES.map((city) => <option key={city} value={city} />)}</datalist>
          <Field label="Beli name" value={me.beli} onChange={(beli) => set({ beli })} onDone={() => set({ beli: beliName(me.beli) })} max={200} hint="Skip it if you don't use Beli" />

          <section aria-labelledby="needs" className="flex flex-col gap-3">
            <h2 id="needs" className="font-body font-bold">Anything you can&apos;t eat?</h2>
            <div className="flex flex-wrap gap-2">
              {FOOD_NEEDS.map((need) => {
                const on = me.needs.includes(need);
                return (
                  <button key={need} type="button" aria-pressed={on} onClick={() => set({ needs: FOOD_NEEDS.filter((n) => (n === need ? !on : me.needs.includes(n))) })} className={chip(on)}>{need}</button>
                );
              })}
            </div>
            <Switch label="Show this to people you eat with" hint="It helps whoever picks the place" on={me.showNeeds} onChange={(showNeeds) => set({ showNeeds })} />
          </section>
        </div>
        <BottomBar>
          {asking ? (
            <div className="w-full"><Confirm question="Leave without saving your changes?" yes="Leave" no="Keep editing" busy={false} onYes={() => leave(HOME)} onNo={stay} /></div>
          ) : (
            <>
              {error && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
              <button type="submit" disabled={busy || !me.name.trim()} className={mainButton}>{busy ? "Saving…" : me.name.trim() ? "Save changes" : "Your card needs a name"}</button>
            </>
          )}
        </BottomBar>
      </form>
    </main>
  );
}

function Field({ label, value, onChange, onDone, max, hint, ...rest }: {
  id?: string; label: string; value: string; onChange: (value: string) => void; onDone?: () => void; max: number; hint?: string; autoComplete?: string; list?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5 font-bold">
      {label}
      <input value={value} onChange={(e) => onChange(e.target.value)} onBlur={onDone} maxLength={max} placeholder={hint} autoComplete="off" {...rest} className={`${field} font-normal`} />
    </label>
  );
}
