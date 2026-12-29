import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cardPaint, clubColors } from "@/lib/club-colors";
import { getInitials } from "@/lib/utils";

type Props = {
  name: string;
  emoji: string | null | undefined;
  city?: string | null;
  /** From lib/club-colors.ts. Anything unknown shows as gold */
  color?: string | null;
  /** A small line above the club's name */
  intro?: ReactNode;
  /** Read out for the round seal on the corner, once something is settled. Leave it out for no seal */
  seal?: string;
  heading?: "h1" | "h2" | "p";
  children?: ReactNode;
};

/** The card itself, with nothing on it: for screens where people fill it in. */
export function CardShell({ color, seal, children }: { color: string | null | undefined; seal?: string; children: ReactNode }) {
  const c = clubColors(color);
  return (
    <div className="w-full text-left relative">
      <div className="mx-3.5 h-3 rounded-t-xl" style={{ background: c.fold }} />
      {/* Extra room at the bottom keeps the seal off the words */}
      <div className={`rounded-t-md rounded-b-[20px] px-5 pt-5 ${seal ? "pb-11" : "pb-6"} flex flex-col gap-4`} style={{ background: cardPaint(color), color: c.text }}>
        {children}
      </div>
      {seal && (
        <span
          role="img"
          aria-label={seal}
          className="land absolute right-5 -bottom-6 w-[60px] h-[60px] rounded-full border-4 border-white flex items-center justify-center"
          style={{ background: c.seal, color: c.sealText }}
        >
          <Check aria-hidden="true" className="w-7 h-7" strokeWidth={3.2} />
        </span>
      )}
    </div>
  );
}

/** A club's invitation card: its color, emoji, name and city. */
export default function ClubCard({ name, emoji, city, color, intro, seal, heading: Heading = "h2", children }: Props) {
  const c = clubColors(color);
  return (
    <CardShell color={color} seal={seal}>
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
          <Heading className="font-sans font-extrabold text-[22px] leading-tight [overflow-wrap:anywhere]">{name}</Heading>
          {city && <p className="text-sm mt-0.5 [overflow-wrap:anywhere]" style={{ color: c.smallText }}>{city}</p>}
        </div>
      </div>
      {children}
    </CardShell>
  );
}

/** The dotted line, then "Dinner on", the night, and where. */
export function CardNight({ color, label = "Dinner on", when, where }: {
  color: string | null | undefined; label?: string; when: string; where?: ReactNode;
}) {
  const c = clubColors(color);
  return (
    <div className="border-t-2 border-dotted pt-4 flex flex-col gap-1" style={{ borderColor: c.smallText }}>
      <p className="text-sm" style={{ color: c.smallText }}>{label}</p>
      <p className="font-sans font-extrabold text-[21px] leading-tight [overflow-wrap:anywhere]">{when.replace(/ (\d+)$/, "\u00a0$1")}</p>
      {where && <p className="font-semibold mt-0.5 [overflow-wrap:anywhere]">{where}</p>}
    </div>
  );
}

/** Initials of who's in, with the words beside them. */
export function CardFaces({ color, names, children }: { color: string | null | undefined; names: string[]; children: ReactNode }) {
  const c = clubColors(color);
  return (
    <div className="flex items-center gap-2.5">
      {names.length > 0 && (
        <span aria-hidden="true" className="flex gap-1 shrink-0">
          {names.slice(0, 4).map((name, i) => (
            <span key={i} className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold" style={{ background: c.face, color: c.faceText }}>
              {getInitials(name)}
            </span>
          ))}
        </span>
      )}
      <span aria-live="polite" className="text-sm font-semibold">{children}</span>
    </div>
  );
}
