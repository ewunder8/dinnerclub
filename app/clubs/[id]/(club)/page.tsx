import Link from "next/link";
import BottomBar from "@/components/BottomBar";
import { mainButton, rowButton, sectionHeading, textLink } from "@/components/styles";
import { getClubInvite } from "@/lib/club-invite";
import { DINNERS_FOR_FACTS } from "@/lib/club-history";
import { loadClub, loadDinnersTab, loadPlacesTab } from "@/lib/club-page";
import { getInviteExpiryLabel } from "@/lib/utils";
import InviteFriends from "../InviteFriends";
import SavedPlaces from "../SavedPlaces";
import SpareSeats from "../SpareSeats";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ seat?: string | string[] }> };

export default async function DinnersTab({ params, searchParams }: Props) {
  const [{ id: clubId }, { seat }] = await Promise.all([params, searchParams]);
  const { club, isNew } = await loadClub(clubId);
  if (isNew) return <NewClub clubId={clubId} />;

  const { works, seats, past, cancelled, soFar } = await loadDinnersTab(clubId);
  const row = "flex items-center gap-3 min-h-[68px] py-2.5 border-b border-black/8 hover:bg-snow transition-colors";

  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-8">
        {works.length > 0 && (
          <section>
            <h2 className={sectionHeading}>In the works</h2>
            {works.map((dinner) => (
              <Link key={dinner.id} href={dinner.href} className={row}>
                <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                  <span className="block font-bold">{dinner.title}</span>
                  <span className="block text-[15px] text-ink-muted">{dinner.line}</span>
                </span>
                {dinner.action && <span className={rowButton}>{dinner.action}</span>}
              </Link>
            ))}
          </section>
        )}

        {seats && <SpareSeats clubId={clubId} city={club.city} seats={seats} calendarFor={typeof seat === "string" ? seat : null} />}

        {(past.length > 0 || cancelled.length > 0) && (
          <section>
            <h2 className={sectionHeading}>Past dinners</h2>
            {past.map((dinner) => (
              <Link key={dinner.id} href={`/clubs/${clubId}/dinners/${dinner.id}`} className={row}>
                <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                  <span className="block font-bold">{dinner.place}</span>
                  <span className="block text-[15px] text-ink-muted">{dinner.about}</span>
                </span>
                {dinner.score
                  ? <span className="font-sans text-xl font-extrabold"><span className="sr-only">Rated </span>{dinner.score}</span>
                  : <span className="text-[15px] text-ink-muted">Not rated</span>}
              </Link>
            ))}
            {past.length > 0 && <Link href={`/discover?club=${clubId}`} className={`${textLink} mt-1`}>See every rating</Link>}
            {cancelled.length > 0 && (
              <details>
                <summary className={`${textLink} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>Show cancelled</summary>
                {cancelled.map((dinner) => (
                  <Link key={dinner.id} href={`/clubs/${clubId}/dinners/${dinner.id}`} className={row}>
                    <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-bold">{dinner.title}</span>
                      <span className="block text-[15px] text-ink-muted">{dinner.day}. Cancelled.</span>
                    </span>
                  </Link>
                ))}
              </details>
            )}
          </section>
        )}

        <section className="flex flex-col gap-2">
          <h2 className={sectionHeading}>So far</h2>
          {soFar.left > 0 ? (
            <p className="text-ink-muted">
              {soFar.left === DINNERS_FOR_FACTS ? `${soFar.left} dinners` : `${soFar.left} more ${soFar.left === 1 ? "dinner" : "dinners"}`} and this club gets its own numbers.
            </p>
          ) : (
            <>
              {soFar.facts.map((fact) => <p key={fact.rest} className="[overflow-wrap:anywhere]"><strong>{fact.strong}</strong> {fact.rest}</p>)}
              {soFar.cuisines.length > 0 && (
                <ul aria-label="What you eat" className="flex flex-wrap gap-2 mt-1">
                  {soFar.cuisines.map(({ name, count }) => <li key={name} className="rounded-full bg-snow px-3.5 py-1.5 text-[15px] font-semibold">{name} {count}</li>)}
                </ul>
              )}
            </>
          )}
        </section>
      </div>
      <BottomBar>
        <Link href={`/clubs/${clubId}/dinners/new`} className={mainButton}>Plan a dinner</Link>
      </BottomBar>
    </>
  );
}

/** One member and no dinners: get people in first. */
async function NewClub({ clubId }: { clubId: string }) {
  const { supabase, club, userId, canInvite } = await loadClub(clubId);
  const [invite, places] = await Promise.all([getClubInvite(supabase, { clubId, userId, canInvite }), loadPlacesTab(clubId)]);
  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-8 flex flex-col gap-8">
        <section className="land flex flex-col gap-3">
          <h2 className={sectionHeading}>Who eats with you?</h2>
          {invite && (
            <>
              <p className="text-ink-muted">Send the link to your group chat. Anyone who has it can join.</p>
              <InviteFriends token={invite.token} worksUntil={getInviteExpiryLabel(invite.expires_at)} clubId={clubId} clubName={club.name} />
            </>
          )}
          <p className="text-ink-muted">You can plan before anyone joins. The dinner link lets them into the club too.</p>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={sectionHeading}>Places to try</h2>
          <SavedPlaces clubId={clubId} city={club.city} places={places} empty="Nothing saved yet. Add the places you keep talking about." />
        </section>
      </div>
      <BottomBar>
        <Link href={`/clubs/${clubId}/dinners/new`} className={mainButton}>Plan your first dinner</Link>
      </BottomBar>
    </>
  );
}
