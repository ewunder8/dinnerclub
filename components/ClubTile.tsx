import { clubColors } from "@/lib/club-colors";

/** A small square of a club's card for lists. Only decoration: always put the club's name beside it. */
export default function ClubTile({ emoji, color }: { emoji: string | null | undefined; color: string | null | undefined }) {
  return (
    <span
      aria-hidden="true"
      className="w-11 h-11 rounded-xl flex items-center justify-center text-2xl leading-none shrink-0"
      style={{ background: clubColors(color).card }}
    >
      {emoji || "🍽️"}
    </span>
  );
}
