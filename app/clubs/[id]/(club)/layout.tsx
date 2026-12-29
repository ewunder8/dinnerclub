import type { ReactNode } from "react";
import Link from "next/link";
import ClubCard, { CardFaces, CardNight } from "@/components/ClubCard";
import TopBar from "@/components/TopBar";
import { barButton } from "@/components/styles";
import { clubColors } from "@/lib/club-colors";
import { loadClub, loadUnfinished } from "@/lib/club-page";
import ClubTabs from "./ClubTabs";

export const metadata = { title: "Your club | dinnerclub" };

/** The bar, the card and the tabs. They stay put while the tab below them changes. */
export default async function ClubLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id: clubId } = await params;
  const { club, names, userId, isOwner, isNew } = await loadClub(clubId);
  const { card } = await loadUnfinished(clubId);
  const count = club.club_members.length;
  const about = [club.city, isNew ? null : count === 1 ? "just you" : `${count} people`].filter(Boolean).join(", ");
  const others = card?.going.length ?? 0;
  const coming = card?.myAnswer === "going" ? [names[userId], ...card.going] : card?.going ?? [];

  const comingWords = () => {
    if (card?.myAnswer === "going") return others === 0 ? "Just you so far" : others === 1 ? `You and ${card.going[0]}` : `You and ${others} others`;
    const theirs = others === 0 ? "" : others === 1 ? `${card!.going[0]} is coming. ` : `${others} are coming. `;
    if (card?.myAnswer === "not_going") return `${theirs}You said no.`;
    return card?.asks ? `${theirs}Are you?` : theirs;
  };

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Your club" back="/dashboard">
        {isOwner && <Link href={`/clubs/${clubId}/settings`} className={barButton}>Edit</Link>}
      </TopBar>
      <div className="w-full max-w-2xl mx-auto px-5 pt-5 flex flex-col gap-4">
        <ClubCard name={club.name} emoji={club.emoji} city={about.charAt(0).toUpperCase() + about.slice(1)} color={club.color} heading="h2">
          {card ? (
            <>
              <CardNight color={club.color} label="Next dinner" when={card.when} where={card.where} />
              {comingWords() && <CardFaces color={club.color} names={coming}>{comingWords()}</CardFaces>}
              <Link href={card.href} className="inline-flex items-center self-start min-h-[44px] -mb-3 font-bold underline underline-offset-4">See the dinner</Link>
            </>
          ) : (
            <p className="border-t-2 border-dotted pt-4 font-semibold" style={{ borderColor: clubColors(club.color).smallText }}>No dinner planned yet</p>
          )}
        </ClubCard>
        {!isNew && <ClubTabs clubId={clubId} />}
      </div>
      {children}
    </main>
  );
}
