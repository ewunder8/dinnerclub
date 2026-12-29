"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { rsvpDinner } from "@/app/clubs/[id]/dinners/[dinnerId]/actions";
import ClubCard, { CardFaces, CardNight } from "@/components/ClubCard";
import ClubTile from "@/components/ClubTile";
import { rowButton, sectionHeading } from "@/components/styles";
import { clubColors } from "@/lib/club-colors";
import type { DashboardCard, DashboardTask } from "@/lib/dashboard";
import { acceptInvite } from "./actions";
import { cn } from "@/lib/utils";

const SHOWN_FIRST = 5;
/** How much was waiting last time, so finishing the last thing can say so */
const WAITING_KEY = "dashboard-waiting";

type Props = { card: DashboardCard | null; tasks: DashboardTask[]; myName: string };

/** The big card and what's waiting on you. Together, because finishing one can empty the other. */
export default function DashboardTop({ card: latestCard, tasks: allTasks, myName }: Props) {
  const router = useRouter();
  // After a No the card stays put until the next visit, so a slip is easy to fix
  const [keptCard, setKeptCard] = useState<DashboardCard | null>(null);
  const card = keptCard ?? latestCard;
  const [saved, setSaved] = useState<{ dinnerId: string | null; answer: "going" | "not_going" | null } | null>(null);
  // Joining a club can bring a sooner dinner to the card, and this answer isn't for that one
  const answer = card?.kind === "next" && saved?.dinnerId === card.dinnerId ? saved.answer : null;
  const [joined, setJoined] = useState<DashboardTask | null>(null);
  const tasks = allTasks.filter((task) => task.key !== joined?.key);
  const [caughtUp, setCaughtUp] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const cardAsks = card?.kind === "next" && card.asks && answer === null;
  const waiting = tasks.length + (cardAsks ? 1 : 0);

  useEffect(() => {
    try {
      const before = Number(sessionStorage.getItem(WAITING_KEY) ?? 0);
      if (waiting > 0) sessionStorage.setItem(WAITING_KEY, String(waiting));
      else sessionStorage.removeItem(WAITING_KEY);
      // Once shown, it stays until the page is left
      setCaughtUp((shown) => waiting === 0 && (shown || before > 0));
    } catch {
      // Storage can be blocked. Then there's just no message
    }
  }, [waiting]);

  const news = [joined && `You're in ${joined.name}.`, caughtUp && "You're all caught up."].filter(Boolean).join(" ");
  const shown = showAll ? tasks : tasks.slice(0, SHOWN_FIRST);

  return (
    <>
      {card && (
        <BigCard
          card={card}
          answer={answer}
          myName={myName}
          onAnswer={(next) => {
            setSaved({ dinnerId: card.kind === "next" ? card.dinnerId : null, answer: next });
            setKeptCard(next === "not_going" ? card : null);
          }}
        />
      )}

      {tasks.length > 0 && (
        <section>
          <h2 className={sectionHeading}>Waiting on you</h2>
          <ul>
            {shown.map((task) => (
              <li key={task.key} className="border-b border-black/8">
                {task.href ? (
                  <Link href={task.href} className="flex items-center gap-3.5 min-h-[76px] py-2.5 hover:bg-snow transition-colors">
                    <TaskWords task={task} />
                    <span className={rowButton}>{task.action}</span>
                  </Link>
                ) : (
                  <InviteRow task={task} onJoined={() => { setJoined(task); router.refresh(); }} />
                )}
              </li>
            ))}
          </ul>
          {tasks.length > shown.length && (
            <button type="button" onClick={() => setShowAll(true)} className="mt-1 min-h-[44px] inline-flex items-center gap-1.5 font-semibold text-slate">
              Show {tasks.length - shown.length} more <ChevronDown aria-hidden="true" className="w-4 h-4" />
            </button>
          )}
        </section>
      )}

      <p aria-live="polite" className={news ? "land font-semibold text-yes" : "sr-only"}>{news}</p>
    </>
  );
}

function TaskWords({ task }: { task: DashboardTask }) {
  return (
    <>
      <ClubTile emoji={task.emoji} color={task.color} />
      <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
        <span className="block font-bold text-ink">{task.title}</span>
        <span className="block text-sm text-ink-muted">{task.sub}</span>
      </span>
    </>
  );
}

function InviteRow({ task, onJoined }: { task: DashboardTask; onJoined: () => void }) {
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const join = async () => {
    setJoining(true);
    setError(null);
    try {
      await acceptInvite(task.inviteId!);
      onJoined();
    } catch {
      // Next.js hides what went wrong on the live site, so say what to do about it
      setError("Couldn't join just now. Try again, or ask for a new invite.");
      setJoining(false);
    }
  };

  return (
    <div className="py-2.5">
      <div className="flex items-center gap-3.5 min-h-[56px]">
        <TaskWords task={task} />
        <button type="button" onClick={join} disabled={joining} aria-label={task.title} className={cn(rowButton, "min-h-[44px] bg-slate text-white hover:bg-slate-light transition-colors disabled:opacity-60")}>
          {joining ? "Joining…" : task.action}
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700 mt-1">{error}</p>}
    </div>
  );
}

function BigCard({ card, answer, myName, onAnswer }: {
  card: DashboardCard; answer: "going" | "not_going" | null; myName: string; onAnswer: (answer: "going" | "not_going" | null) => void;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (card.kind === "welcome") {
    return (
      <ClubCard name="Your dinner club" emoji="🍽️" color="gold" intro={`Welcome${myName ? `, ${myName}` : ""}`}>
        <p>Start a club with the friends you eat with. Then pick a night together, vote on a place, and go.</p>
      </ClubCard>
    );
  }

  const c = clubColors(card.color);
  const cardLink = "inline-flex items-center self-start min-h-[44px] -mb-3 font-bold underline underline-offset-4";

  if (card.kind === "plan") {
    return (
      <ClubCard name={card.name} emoji={card.emoji} city={card.sub} color={card.color} intro={card.opener}>
        <Link href={`/clubs/${card.clubId}/dinners/new`} className={cardLink}>Plan this one</Link>
      </ClubCard>
    );
  }

  const myAnswer = card.kind === "next" ? answer ?? card.myAnswer : null;
  const asks = card.kind === "next" && card.asks && answer === null;

  const save = async (next: "going" | "not_going") => {
    if (card.kind !== "next" || !card.dinnerId) return;
    setSaving(true);
    setError(null);
    const result = await rsvpDinner({ dinnerId: card.dinnerId, status: next }).catch(() => ({ error: "failed" }));
    setSaving(false);
    if (result.error) {
      setError("That didn't save. Check your connection and tap it again.");
      return;
    }
    onAnswer(next);
    // The host may have something new to do. After a No the page stays as it is
    if (next === "going") router.refresh();
  };

  return (
    <ClubCard name={card.name} emoji={card.emoji} city={card.sub} color={card.color} intro={card.opener}>
      <CardNight color={card.color} when={card.when} where={card.where} />
      {asks && (
        <div className="flex flex-col gap-2">
          <p className="font-bold">Are you coming?</p>
          <div className="grid grid-cols-2 gap-2">
            {(["going", "not_going"] as const).map((value) => (
              <button
                key={value}
                type="button"
                disabled={saving}
                onClick={() => save(value)}
                className="min-h-[48px] rounded-xl bg-white text-ink font-bold hover:bg-snow transition-colors disabled:opacity-60"
              >
                {value === "going" ? "Yes" : "No"}
              </button>
            ))}
          </div>
          {error && <p role="alert" className="text-sm font-semibold">{error}</p>}
        </div>
      )}
      {card.kind === "next" && myAnswer && (
        <CardFaces color={card.color} names={myAnswer === "going" ? [myName || "You", ...card.going] : card.going}>
          {myAnswer === "not_going" ? "You said no" : goingWords(card.going)}
        </CardFaces>
      )}
      <Link href={card.href} className={cardLink} style={{ color: c.text }}>
        {card.kind === "next" && !card.dinnerId ? "See the club" : "See the dinner"}
      </Link>
    </ClubCard>
  );
}

function goingWords(others: string[]): string {
  if (others.length === 0) return "Just you so far";
  if (others.length === 1) return `You and ${others[0]}`;
  return `You and ${others.length} others`;
}
