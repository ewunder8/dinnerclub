"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import ClubTile from "@/components/ClubTile";
import Sheet from "@/components/Sheet";
import { mainButton } from "@/components/styles";

type Props = { clubs: { id: string; name: string; emoji: string | null; color: string }[] };

const row = "flex items-center gap-3.5 min-h-[64px] py-2 px-2 -mx-2 rounded-xl font-bold text-ink hover:bg-snow transition-colors [overflow-wrap:anywhere]";

export default function PlanDinnerButton({ clubs }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={mainButton}>Plan a dinner</button>
      {open && (
        <Sheet title="Who's it for?" onClose={() => setOpen(false)}>
          <ul className="flex flex-col">
            {clubs.map((club) => (
              <li key={club.id}>
                <Link href={`/clubs/${club.id}/dinners/new`} className={row}>
                  <ClubTile emoji={club.emoji} color={club.color} />
                  {club.name}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/dinners/new" className={row}>
                <ClubTile emoji="🎉" color="gold" />
                <span>
                  A one-off dinner
                  <span className="block text-sm font-normal text-ink-muted">A birthday, a visit, anything without a club</span>
                </span>
              </Link>
            </li>
            {clubs.length === 0 && (
              <li>
                <Link href="/clubs/new" className={row}>
                  <span aria-hidden="true" className="w-11 h-11 rounded-xl border-2 border-dashed border-ink-faint flex items-center justify-center shrink-0">
                    <Plus className="w-5 h-5" />
                  </span>
                  A new club
                </Link>
              </li>
            )}
          </ul>
        </Sheet>
      )}
    </>
  );
}
