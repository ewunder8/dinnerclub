import Link from "next/link";
import Stepper from "@/components/Stepper";
import UserAvatar from "@/components/UserAvatar";
import { sectionHeading, textLink } from "@/components/styles";
import type { Guest } from "@/lib/dinner-page";

const LOOKS = { going: "bg-yes text-white", not_going: "bg-ink-muted text-white", none: "bg-snow text-ink" };

function answerWords({ answer, plusOnes }: Guest): string {
  if (answer === "going") return plusOnes > 0 ? `Coming, plus ${plusOnes}` : "Coming";
  return answer === "not_going" ? "Can't" : "Not yet";
}

type Props = {
  guests: Guest[];
  userId: string;
  /** 0 when guests aren't allowed */
  guestsEach: number;
  /** Left out once answers can't change */
  onPlusOnes?: (plusOnes: number) => void;
  onChangeAnswer?: () => void;
};

/** Everyone, with what they said. */
export default function ComingList({ guests, userId, guestsEach, onPlusOnes, onChangeAnswer }: Props) {
  const me = guests.find((guest) => guest.id === userId);
  // Someone may have said more before the host lowered the limit
  const most = Math.max(guestsEach, me?.plusOnes ?? 0);

  return (
    <section>
      <h2 className={`${sectionHeading} mb-1`}>Who&apos;s coming</h2>
      {me?.answer === "going" && onPlusOnes && most > 0 && (
        <div className="land flex items-center justify-between gap-3 rounded-2xl bg-snow px-4 py-3 my-2">
          <span>
            <span className="block font-bold">Bringing anyone?</span>
            <span className="block text-[15px] text-ink-muted">
              {me.plusOnes === 0 ? "Just you" : `You and ${me.plusOnes} ${me.plusOnes === 1 ? "guest" : "guests"}`}
            </span>
          </span>
          <Stepper value={me.plusOnes} min={0} max={most} one="guest" onChange={onPlusOnes} />
        </div>
      )}
      <ul>
        {guests.map((guest) => (
          <li key={guest.id} className="flex items-center gap-3 min-h-[56px] border-b border-black/8">
            <Link href={guest.id === userId ? "/profile" : `/users/${guest.id}`} className="flex-1 min-w-0 min-h-[52px] flex items-center gap-3 hover:underline underline-offset-4">
              <span aria-hidden="true" className="contents"><UserAvatar name={guest.name} avatarUrl={guest.avatarUrl} /></span>
              <span className="min-w-0 font-semibold [overflow-wrap:anywhere]">{guest.id === userId ? "You" : guest.name}</span>
            </Link>
            <span className={`shrink-0 rounded-full px-3 py-1 text-[15px] font-bold ${LOOKS[guest.answer ?? "none"]}`}>{answerWords(guest)}</span>
          </li>
        ))}
      </ul>
      {me?.answer && onChangeAnswer && <button type="button" onClick={onChangeAnswer} className={textLink}>Change my answer</button>}
    </section>
  );
}
