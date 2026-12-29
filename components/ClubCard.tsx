import type { ReactNode } from "react";
import { clubColors } from "@/lib/club-colors";

type Props = {
  name: string;
  emoji: string | null | undefined;
  city?: string | null;
  /** From lib/club-colors.ts. Anything unknown shows as gold */
  color?: string | null;
  /** A small line above the club's name */
  intro?: ReactNode;
  heading?: "h1" | "h2" | "p";
  children?: ReactNode;
};

/** A club's invitation card: its color, emoji, name and city. */
export default function ClubCard({ name, emoji, city, color, intro, heading: Heading = "h2", children }: Props) {
  const c = clubColors(color);
  return (
    <div className="w-full text-left">
      <div className="mx-3.5 h-3 rounded-t-xl" style={{ background: c.fold }} />
      <div className="rounded-t-md rounded-b-[20px] px-5 pt-5 pb-6 flex flex-col gap-4" style={{ background: c.card, color: c.text }}>
        {intro && <p className="text-sm" style={{ color: c.smallText }}>{intro}</p>}
        <div className="flex items-center gap-3.5">
          <span
            aria-hidden="true"
            className="w-[52px] h-[52px] rounded-full flex items-center justify-center text-[28px] leading-none shrink-0"
            style={{ background: c.circle }}
          >
            {emoji || "🍽️"}
          </span>
          <div className="min-w-0">
            <Heading className="font-sans font-extrabold text-2xl leading-tight [overflow-wrap:anywhere]">{name}</Heading>
            {city && <p className="text-sm mt-0.5 [overflow-wrap:anywhere]" style={{ color: c.smallText }}>{city}</p>}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
