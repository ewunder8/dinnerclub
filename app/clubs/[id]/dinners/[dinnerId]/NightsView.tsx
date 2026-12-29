"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardNight } from "@/components/ClubCard";
import NightQuestions from "@/components/NightQuestions";
import { mainButton, plainButton, sectionHeading, textLink } from "@/components/styles";
import {
  bestNight, formatNight, listWith, maybePlaces, myAnswers, nightCount, replyHeading, tallyHeading, tallyNights, whoCant,
  type NightAnswers, type NightResponse, type NightRow,
} from "@/lib/nights";
import type { Place } from "@/lib/place-text";
import { shareLink } from "@/lib/share-link";
import { answerNights, lockDate } from "./planning-actions";
import SuggestPlace from "./SuggestPlace";

export type DinnerClub = { id: string; name: string; emoji: string | null; city: string | null; color: string | null };

type Props = {
  dinnerId: string;
  club: DinnerClub;
  hostedBy: string | null;
  nights: { id: string; date: string }[];
  members: { id: string; name: string }[];
  responses: NightResponse[];
  /** Places suggested so far, in order */
  places: { id: string; name: string }[];
  userId: string;
  isHost: boolean;
  today: string;
  canSuggest: boolean;
  wishlist: Place[];
  shareUrl: string;
  children: ReactNode;
};

const NOT_SAVED = "That wasn't saved. Check your connection and tap it again.";

/** While the club picks a night: your answers, how everyone's add up, and the host's lock. */
export default function NightsView({
  dinnerId, club, hostedBy, nights, members, responses, places, userId, isHost, today, canSuggest, wishlist, shareUrl, children,
}: Props) {
  const router = useRouter();
  const [changing, setChanging] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [locking, startLocking] = useTransition();

  // What you've tapped here, on top of what's saved
  const [tapped, setTapped] = useState<NightAnswers>({});
  const saved = myAnswers(responses, userId, nights);
  const answers = { ...saved, ...tapped };

  const open = nights.filter((night) => night.date >= today).map((night) => night.date);
  const answered = open.every((night) => answers[night]);
  const asking = open.length > 0 && (changing || !answered);

  // Quick taps save one at a time, so the last one wins instead of colliding
  const lastSave = useRef<Promise<unknown>>(Promise.resolve());

  const answer = (changed: NightAnswers) => {
    setTapped((now) => ({ ...now, ...changed }));
    const save = lastSave.current.then(() => answerNights({ dinnerId, answers: changed })).catch(() => ({ error: NOT_SAVED }));
    lastSave.current = save;
    save.then(({ error }) => {
      if (error) {
        toast.error(error);
        // Back to what's really saved, unless it was tapped again since
        setTapped((now) => Object.fromEntries(Object.entries(now).filter(([night, value]) => changed[night] !== value)));
      }
      router.refresh();
    });
  };

  // Your own row counts straight away
  const tally = tallyNights({
    nights, members, today,
    responses: [
      ...responses.filter((r) => r.user_id !== userId),
      ...nights.flatMap(({ id, date }) =>
        answers[date] ? [{ user_id: userId, date_id: id, available: answers[date], none_of_the_above: false }] : []),
    ],
  });
  const choice = picked ?? bestNight(tally);

  const lock = () => {
    if (!choice) return;
    startLocking(async () => {
      const { error } = await lockDate({ dinnerId, date: choice }).catch(() => ({ error: "That wasn't saved. Try again." }));
      if (error) toast.error(error);
      else toast.success(`${formatNight(choice).split(",")[0]} it is. Next, where to eat.`);
      startLocking(() => router.refresh());
    });
  };

  const when = listWith("or", (open.length > 0 ? open : nights.map((night) => night.date)).map((night) => formatNight(night, "short")));
  const showTally = !asking || isHost;

  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
        <ClubCard name={club.name} emoji={club.emoji} city={hostedBy ?? club.city} color={club.color}>
          <CardNight color={club.color} when={when} where={maybePlaces(places.map((place) => place.name))} />
        </ClubCard>

        {asking && <NightQuestions nights={open} answers={answers} onAnswer={answer} />}
        {changing && answered && (
          <button type="button" onClick={() => setChanging(false)} className={plainButton}>Done</button>
        )}

        {!asking && open.length > 0 && (
          <section className="land">
            <h2 aria-live="polite" className="font-sans font-extrabold text-2xl">{replyHeading(answers)}</h2>
            <p className="text-ink-muted">{isHost ? "Lock in a night whenever you're ready." : "You'll hear once the night is set."}</p>
            <button type="button" onClick={() => setChanging(true)} className={textLink}>Change my answers</button>
          </section>
        )}

        {showTally && (
          <section className="flex flex-col gap-3">
            <h2 aria-live="polite" className={sectionHeading}>{tallyHeading(tally)}</h2>
            {tally.rows.map((row) => (
              <NightTallyRow
                key={row.id}
                row={row}
                total={tally.total}
                chosen={choice === row.date}
                onPick={isHost && !row.past ? () => setPicked(row.date) : undefined}
              />
            ))}
          </section>
        )}

        {!asking && canSuggest && open.length > 0 && (
          <section className="flex flex-col gap-3">
            <h2 className={sectionHeading}>Know a good spot?</h2>
            {places.length > 0 && <p className="text-ink-muted -mt-2 [overflow-wrap:anywhere]">On the list: {listWith("and", places.map((place) => place.name))}.</p>}
            <button type="button" onClick={() => setSuggesting(true)} className={plainButton}>Suggest a place</button>
          </section>
        )}

        {open.length > 0 && (
          <button
            type="button"
            onClick={() => shareLink({ title: club.name, text: "When can you do dinner?", url: shareUrl })}
            className={`${textLink} self-start`}
          >
            Share this dinner
          </button>
        )}

        {children}
      </div>

      {suggesting && (
        <SuggestPlace dinnerId={dinnerId} city={club.city} wishlist={wishlist} listed={places.map((place) => place.id)} onClose={() => setSuggesting(false)} />
      )}

      {isHost && (
        <BottomBar>
          {open.length === 0 ? (
            <Link href={`/clubs/${club.id}/dinners/new`} className={mainButton}>Plan another dinner</Link>
          ) : (
            <button type="button" onClick={lock} disabled={!choice || locking} className={mainButton}>
              {locking ? "Locking it in…" : choice ? `Lock in ${formatNight(choice)}` : "Pick a night to lock in"}
            </button>
          )}
        </BottomBar>
      )}
    </>
  );
}

/** One night, with a piece of the bar for each member. Hosts can tap it. */
function NightTallyRow({ row, total, chosen, onPick }: { row: NightRow; total: number; chosen: boolean; onPick?: () => void }) {
  const pieces = [
    ...row.yes.map(() => "bg-yes"), ...row.maybe.map(() => "bg-maybe"), ...row.no.map(() => "bg-ink-muted"), ...row.waiting.map(() => "bg-black/10"),
  ];
  const inside = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="font-bold text-[17px]">{formatNight(row.date)}</span>
        <span className="shrink-0 text-[15px] font-semibold">{row.past ? "Gone by" : nightCount(row, total)}</span>
      </span>
      <span aria-hidden="true" className="flex gap-1">
        {pieces.map((color, i) => <span key={i} className={`h-2 flex-1 rounded-full ${color}`} />)}
      </span>
      <span className="block text-[15px] text-ink-muted [overflow-wrap:anywhere]">{whoCant(row)}</span>
    </>
  );
  const box = "rounded-2xl p-4 flex flex-col gap-2.5 text-left";
  if (!onPick) return <div className={`${box} border border-black/8 ${row.past ? "opacity-70" : ""}`}>{inside}</div>;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      onClick={onPick}
      className={`${box} transition-colors ${chosen ? "border-2 border-slate bg-snow p-[15px]" : "border border-ink-faint/50 bg-white hover:bg-snow"}`}
    >
      {inside}
    </button>
  );
}
