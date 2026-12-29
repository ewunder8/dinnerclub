import Link from "next/link";
import BottomBar from "@/components/BottomBar";
import PlanDinnerButton from "@/components/PlanDinnerButton";
import SoFar from "@/components/SoFar";
import TopBar from "@/components/TopBar";
import { chip, sectionHeading, textLink } from "@/components/styles";
import { cardPaint, clubColors } from "@/lib/club-colors";
import { loadEveryPastDinner } from "@/lib/past-dinners-page";
import { pastList, type Ticket } from "@/lib/past-list";
import { cn } from "@/lib/utils";

export const metadata = { title: "Past dinners | dinnerclub" };

const bigHeading = "font-sans text-[28px] font-extrabold leading-[1.12] [overflow-wrap:anywhere]";

export default async function PastDinnersPage({ searchParams }: { searchParams: Promise<{ club?: string | string[]; best?: string | string[] }> }) {
  const [{ club, best: bestText }, { userId, clubs, dinners, names }] = await Promise.all([searchParams, loadEveryPastDinner()]);
  const best = bestText === "1";
  const { heading, filters, picked, tickets, soFar } = pastList({ dinners, clubs, names, userId, club: typeof club === "string" ? club : null, best });

  const address = (to: { club: string | null; best: boolean }) => {
    const query = new URLSearchParams({ ...(to.club ? { club: to.club } : {}), ...(to.best ? { best: "1" } : {}) });
    return `/discover${query.size > 0 ? `?${query}` : ""}`;
  };
  // Replaces, so Back leaves the page instead of going through every filter
  const stay = { replace: true, scroll: false };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Past dinners" back="/dashboard" />
      {dinners.length === 0 ? (
        <>
          <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-8 flex flex-col gap-3">
            <h2 className={bigHeading}>Your first dinner goes here</h2>
            <p className="text-ink-muted">After a dinner, everyone rates it. The scores and notes land here, so you know where to go back to.</p>
          </div>
          <BottomBar><PlanDinnerButton clubs={clubs} /></BottomBar>
        </>
      ) : (
        <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-10 flex flex-col gap-6">
          <h2 className={bigHeading}>{heading}</h2>
          {filters.length > 0 && (
            <nav aria-label="Show" className="flex flex-wrap gap-2">
              {filters.map(({ name, club, on }) => (
                <Link key={club ?? "all"} href={address({ club, best })} {...stay} aria-current={on || undefined} className={cn(chip(on), "inline-flex items-center [overflow-wrap:anywhere]")}>{name}</Link>
              ))}
            </nav>
          )}
          <section aria-label="Dinners">
            {tickets.length > 1 && (
              <Link href={address({ club: picked, best: !best })} {...stay} className={cn(textLink, "mb-1")}>
                {best ? "Best first. Show newest first" : "Newest first. Show best first"}
              </Link>
            )}
            <ul className="flex flex-col gap-3">
              {tickets.map((ticket) => <li key={ticket.id}><DinnerTicket {...ticket} /></li>)}
            </ul>
          </section>
          <section className="flex flex-col gap-2">
            <h2 className={cn(sectionHeading, "[overflow-wrap:anywhere]")}>{soFar.heading}</h2>
            {soFar.needMore ? <p className="text-ink-muted">{soFar.needMore}</p> : <SoFar facts={soFar.facts} cuisines={soFar.cuisines} />}
          </section>
        </div>
      )}
    </main>
  );
}

function DinnerTicket({ href, place, about, color, score, rated, note }: Ticket) {
  const c = clubColors(color);
  return (
    <Link href={href} className="flex items-stretch rounded-2xl">
      <span className="shrink-0 w-[88px] rounded-l-2xl rounded-r px-2 py-3.5 flex flex-col items-center justify-center text-center" style={{ background: cardPaint(color), color: c.text }}>
        {score && <span className="font-sans text-[28px] font-extrabold leading-tight"><span className="sr-only">Score </span>{score}</span>}
        <span className="text-sm">{rated}</span>
      </span>
      <span className="flex-1 min-w-0 rounded-l rounded-r-2xl border-l-2 border-dotted border-white bg-snow px-4 py-3.5 [overflow-wrap:anywhere]">
        <span className="block text-[17px] font-bold leading-snug">{place}</span>
        <span className="block text-[15px] text-ink-muted">{about}</span>
        {note && <span className="block mt-1.5 line-clamp-3">&ldquo;{note}&rdquo;</span>}
      </span>
    </Link>
  );
}
