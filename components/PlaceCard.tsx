import type { ReactNode } from "react";
import UserAvatar from "./UserAvatar";

type Props = {
  name: string;
  avatarUrl: string | null;
  city?: ReactNode;
  heading?: "h1" | "h2" | "p";
  /** Shown instead of the name, for screens where people fill it in */
  children?: ReactNode;
};

/** The folded card at someone's seat. Plain paper, so a person never looks like a club. */
export default function PlaceCard({ name, avatarUrl, city, heading: Heading = "h2", children }: Props) {
  return (
    <section aria-label="Place card">
      <div aria-hidden="true" className="h-[34px] mx-3 bg-slate/20 [clip-path:polygon(4%_0,96%_0,100%_100%,0_100%)]" />
      <div className="bg-snow border-b-[5px] border-slate/20 rounded-b-lg px-5 pt-6 pb-5 flex flex-col items-center text-center gap-2">
        <span aria-hidden="true" className="contents"><UserAvatar name={name || "?"} avatarUrl={avatarUrl} size="xl" /></span>
        {name && <Heading className="max-w-full font-sans text-[30px] font-extrabold leading-[1.12] [overflow-wrap:anywhere]">{name}</Heading>}
        {city && <p className="max-w-full text-ink-muted [overflow-wrap:anywhere]">{city}</p>}
        {children}
      </div>
    </section>
  );
}
