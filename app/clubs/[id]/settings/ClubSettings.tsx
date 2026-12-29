"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import BottomBar from "@/components/BottomBar";
import ClubCardEditor, { type ClubFields } from "@/components/ClubCardEditor";
import Confirm from "@/components/Confirm";
import Sheet from "@/components/Sheet";
import Switch from "@/components/Switch";
import TopBar from "@/components/TopBar";
import { chip, field, mainButton, plainButton, sectionHeading } from "@/components/styles";
import { isClubName } from "@/lib/club-details";
import { cn } from "@/lib/utils";
import { deleteClub, handOver, saveClub } from "./actions";

type Settings = ClubFields & { anyoneCanInvite: boolean; spareSeats: boolean };
type Person = { id: string; name: string };
type Props = { clubId: string; now: Settings; isMainOwner: boolean; others: Person[] };

const FAILED = { error: "That wasn't saved. Check your connection and try again." };

export default function ClubSettings({ clubId, now, isMainOwner, others }: Props) {
  const router = useRouter();
  const [club, setClub] = useState(now);
  const [open, setOpen] = useState<"hand-over" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Saves, then leaves for a page that shows it. If it fails, everything here stays */
  const run = async (action: () => Promise<{ error?: string }>, after: string, to: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action().catch(() => FAILED);
    if (result.error) {
      setError(result.error);
      setBusy(false);
      return;
    }
    toast.success(after);
    router.replace(to);
    router.refresh();
  };

  const home = `/clubs/${clubId}`;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (club.name.trim()) run(() => saveClub({ clubId, ...club }), "Saved.", home);
  };
  const show = (panel: typeof open) => { setError(null); setOpen(panel); };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Edit club" back={home} />
      <form onSubmit={submit} className="flex-1 flex flex-col">
        <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
          <ClubCardEditor club={club} onChange={(card) => setClub({ ...club, ...card })} />
          <section className="flex flex-col divide-y divide-black/8">
            <Switch label="Anyone can invite" hint="Off means only owners can share the link" on={club.anyoneCanInvite} busy={busy} onChange={(on) => setClub({ ...club, anyoneCanInvite: on })} />
            <Switch label="Spare seats" hint="People can offer a table they can't use" on={club.spareSeats} busy={busy} onChange={(on) => setClub({ ...club, spareSeats: on })} />
          </section>
          {isMainOwner && (
            <section className="flex flex-col gap-2">
              {others.length > 0 && <button type="button" onClick={() => show("hand-over")} className={plainButton}>Hand the club to someone else</button>}
              <button type="button" onClick={() => show("delete")} className={cn(plainButton, "border-red-700 text-red-700")}>Delete this club</button>
            </section>
          )}
        </div>
        <BottomBar>
          {error && !open && <p role="alert" className="text-sm text-red-700 self-start pb-1">{error}</p>}
          <button type="submit" disabled={busy || !club.name.trim()} className={mainButton}>
            {busy && !open ? "Saving…" : club.name.trim() ? "Save changes" : "Your club needs a name"}
          </button>
        </BottomBar>
      </form>
      {open === "hand-over" && (
        <HandOver others={others} busy={busy} error={error} onClose={() => show(null)} onPick={(person) => run(() => handOver({ clubId, userId: person.id }), `${person.name} runs the club now.`, home)} />
      )}
      {open === "delete" && (
        <DeleteClub name={now.name} busy={busy} error={error} onClose={() => show(null)} onDelete={(typed) => run(() => deleteClub({ clubId, typed }), `${now.name} is deleted.`, "/dashboard")} />
      )}
    </main>
  );
}

const Problem = ({ children }: { children: string | null }) => children && <p role="alert" className="text-sm text-red-700">{children}</p>;

function HandOver({ others, busy, error, onClose, onPick }: { others: Person[]; busy: boolean; error: string | null; onClose: () => void; onPick: (person: Person) => void }) {
  const [person, setPerson] = useState<Person | null>(null);
  return (
    <Sheet title="Hand the club over" onClose={onClose}>
      <p className="text-ink-muted -mt-2">Who runs it from now on? You&apos;ll be a regular member.</p>
      <div className="flex flex-wrap gap-2">
        {others.map((other) => (
          <button key={other.id} type="button" aria-pressed={other === person} disabled={busy} onClick={() => setPerson(other)} className={cn(chip(other === person), "[overflow-wrap:anywhere]")}>{other.name}</button>
        ))}
      </div>
      {person && <Confirm key={person.id} question={`Hand the club to ${person.name}? Only they can give it back.`} yes="Hand it over" no="Not now" busy={busy} onYes={() => onPick(person)} onNo={() => setPerson(null)} />}
      <Problem>{error}</Problem>
    </Sheet>
  );
}

function DeleteClub({ name, busy, error, onClose, onDelete }: { name: string; busy: boolean; error: string | null; onClose: () => void; onDelete: (typed: string) => void }) {
  const [typed, setTyped] = useState("");
  const sure = isClubName(typed, name);
  return (
    <Sheet title="Delete this club" onClose={onClose}>
      <p>Every dinner, rating and saved place goes with it, for everyone in the club. This can&apos;t be undone.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (sure) onDelete(typed); }} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 font-bold">
          <span className="[overflow-wrap:anywhere]">Type {name} to delete it</span>
          <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="none" className={cn(field, "font-normal")} />
        </label>
        <Problem>{error}</Problem>
        <button type="submit" disabled={!sure || busy} className={cn(mainButton, "bg-red-700 hover:bg-red-800")}>{busy ? "Deleting…" : "Delete it for good"}</button>
      </form>
    </Sheet>
  );
}
