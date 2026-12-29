import type { ReactNode } from "react";
import Link from "next/link";
import ClubTile from "@/components/ClubTile";
import PlaceCard from "@/components/PlaceCard";
import { Tags } from "@/components/SoFar";
import StarIcon from "@/components/StarIcon";
import { sectionHeading, textLink } from "@/components/styles";
import type { Profile } from "@/lib/profile-data";

/** Someone's place card and what they like to eat. Yours and a friend's look the same. */
export default function ProfileView({ person, children }: { person: Profile; children?: ReactNode }) {
  const { mine } = person;
  return (
    <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-10 flex flex-col gap-7">
      <PlaceCard name={person.name} avatarUrl={person.avatarUrl} city={person.city}>
        {person.beli && (
          <a href={person.beli} target="_blank" rel="noopener noreferrer" className={textLink}>{mine ? "Your Beli" : `See ${person.firstName} on Beli`}</a>
        )}
      </PlaceCard>
      <p className="text-lg font-semibold [overflow-wrap:anywhere]">{person.sentence}</p>

      {person.favorites.length > 0 && (
        <section>
          <h2 className={sectionHeading}>{mine ? "Your favorites" : `${person.firstName}'s favorites`}</h2>
          <ul>
            {person.favorites.map(({ placeId, name, score }) => (
              <li key={placeId} className="min-h-[56px] py-2 border-b border-black/8 flex items-center justify-between gap-3.5">
                <span className="min-w-0 font-bold [overflow-wrap:anywhere]">{name}</span>
                <span role="img" aria-label={`${score} stars`} className="shrink-0 flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((n) => <StarIcon key={n} on={n <= score} />)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {person.picks.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h2 className={sectionHeading}>{mine ? "You usually pick" : "Usually picks"}</h2>
          <Tags label="Usual picks" tags={person.picks} />
        </section>
      )}

      {(mine || person.needs.length > 0) && (
        <section className="flex flex-col gap-1.5">
          <h2 className={sectionHeading}>Can&apos;t eat</h2>
          <Tags label="Food needs" tags={person.needs.length > 0 ? person.needs : ["Nothing. You eat it all."]} />
          {mine && person.needs.length > 0 && <p className="text-[15px] text-ink-muted">{person.showsNeeds ? "People you eat with can see this." : "Only you can see this."}</p>}
        </section>
      )}

      {person.shared.length > 0 && (
        <section>
          <h2 className={sectionHeading}>{person.shared.length === 1 ? "The club you share" : "Clubs you share"}</h2>
          <ul>
            {person.shared.map((club) => (
              <li key={club.id} className="border-b border-black/8">
                <Link href={`/clubs/${club.id}`} className="flex items-center gap-3.5 min-h-[68px] py-2 font-bold hover:bg-snow transition-colors">
                  <ClubTile emoji={club.emoji} color={club.color} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{club.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {children}
    </div>
  );
}
