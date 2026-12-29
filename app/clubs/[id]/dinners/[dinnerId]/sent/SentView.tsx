"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardFaces, CardNight } from "@/components/ClubCard";
import Sheet from "@/components/Sheet";
import TopBar from "@/components/TopBar";
import { chip, field, mainButton, plainButton, sectionHeading } from "@/components/styles";
import { clubColors } from "@/lib/club-colors";
import { formatNight, inForNights, listWith } from "@/lib/nights";
import { shareLink } from "@/lib/share-link";
import { addCohost, removeCohost, saveDinnerExtras } from "../actions";

type Person = { id: string; name: string };

type Props = {
  dinnerId: string;
  dinnerPath: string;
  club: { name: string; emoji: string | null; city: string | null; color: string | null };
  hostName: string;
  nights: string[];
  shareUrl: string;
  title: string;
  plusOnes: boolean;
  /** Everyone in the club but the host */
  others: Person[];
  cohostIds: string[];
};

const MESSAGE = "When can you do dinner?";
const NOT_SAVED = "That wasn't saved. Try again.";

export default function SentView({ dinnerId, dinnerPath, club, hostName, nights, shareUrl, others, ...saved }: Props) {
  const [title, setTitle] = useState(saved.title);
  const [plusOnes, setPlusOnes] = useState(saved.plusOnes);
  const [cohostIds, setCohostIds] = useState(saved.cohostIds);
  const [sheet, setSheet] = useState<"cohost" | "name" | null>(null);
  const [busy, setBusy] = useState(false);

  const c = clubColors(club.color);
  const when = listWith("or", nights.map((night) => formatNight(night, "short")));
  const cohosts = others.filter((person) => cohostIds.includes(person.id)).map((person) => person.name);

  /** Runs one save at a time, and says so when it fails */
  const save = async (action: () => Promise<{ error?: string }>): Promise<boolean> => {
    setBusy(true);
    const { error } = await action().catch(() => ({ error: NOT_SAVED }));
    setBusy(false);
    if (error) toast.error(error);
    return !error;
  };

  const togglePlusOnes = async () => {
    if (await save(() => saveDinnerExtras({ dinnerId, plusOnes: !plusOnes }))) setPlusOnes(!plusOnes);
  };

  const toggleCohost = async (id: string) => {
    const isCohost = cohostIds.includes(id);
    if (await save(() => (isCohost ? removeCohost : addCohost)({ dinnerId, userId: id }))) {
      setCohostIds(isCohost ? cohostIds.filter((other) => other !== id) : [...cohostIds, id]);
    }
  };

  const rename = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const next = String(new FormData(e.currentTarget).get("title") ?? "").trim();
    if (next && (await save(() => saveDinnerExtras({ dinnerId, title: next })))) {
      setTitle(next);
      setSheet(null);
    }
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title={title || "Dinner"} back={`${dinnerPath.split("/dinners")[0]}`} />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
        <ClubCard name={club.name} emoji={club.emoji} city={club.city} color={club.color}>
          <CardNight color={club.color} when={when} />
          <CardFaces color={club.color} names={[hostName]}>{inForNights(nights.length)}</CardFaces>
        </ClubCard>

        <section className="land flex flex-col gap-3">
          <h2 className={sectionHeading}>
            {others.length > 0 ? `Sent to ${others.length} ${others.length === 1 ? "member" : "members"}. Share it in the group chat too.` : "Ready to share."}
          </h2>
          <div className="self-end w-[270px] max-w-full rounded-[20px] rounded-br-md bg-slate text-white p-3 flex flex-col gap-2.5 text-[15px]">
            <p className="px-1">{MESSAGE}</p>
            <div className="rounded-xl p-3 flex items-center gap-2.5" style={{ background: c.card, color: c.text }}>
              <span aria-hidden="true" className="text-2xl">{club.emoji || "🍽️"}</span>
              <span className="min-w-0">
                <span className="block font-bold [overflow-wrap:anywhere]">{club.name}</span>
                <span className="block text-sm">{when}</span>
              </span>
            </div>
          </div>
          <button type="button" onClick={() => shareLink({ title: club.name, text: MESSAGE, url: shareUrl })} className={plainButton}>
            Share in the group chat
          </button>
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="font-body text-[15px] text-ink-muted">Extras, whenever you want them</h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={togglePlusOnes} disabled={busy} aria-pressed={plusOnes} className={chip(plusOnes)}>
              {plusOnes ? "Plus-ones allowed" : "Allow plus-ones"}
            </button>
            {others.length > 0 && (
              <button type="button" onClick={() => setSheet("cohost")} className={`${chip(cohosts.length > 0)} [overflow-wrap:anywhere]`}>
                {cohosts.length === 0 ? "Add a cohost" : `${listWith("and", cohosts)} ${cohosts.length === 1 ? "is" : "are"} cohosting`}
              </button>
            )}
            <button type="button" onClick={() => setSheet("name")} className={chip(false)}>Name the dinner</button>
          </div>
        </section>
      </div>

      {sheet === "cohost" && (
        <Sheet title="Add a cohost" onClose={() => setSheet(null)} footer={<button type="button" onClick={() => setSheet(null)} className={mainButton}>Done</button>}>
          <p className="text-ink-muted">Cohosts can lock the night and pick the winner, like you.</p>
          <div className="flex flex-wrap gap-2">
            {others.map((person) => (
              <button key={person.id} type="button" onClick={() => toggleCohost(person.id)} disabled={busy} aria-pressed={cohostIds.includes(person.id)} className={chip(cohostIds.includes(person.id))}>
                {person.name}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === "name" && (
        <Sheet title="Name the dinner" onClose={() => setSheet(null)}>
          <form onSubmit={rename} className="flex flex-col gap-3">
            <input name="title" aria-label="Dinner name" defaultValue={title} maxLength={60} required autoFocus className={field} />
            <button type="submit" disabled={busy} className={mainButton}>{busy ? "Saving…" : "Save name"}</button>
          </form>
        </Sheet>
      )}

      <BottomBar>
        <Link href={dinnerPath} className={mainButton}>See the dinner</Link>
      </BottomBar>
    </main>
  );
}
