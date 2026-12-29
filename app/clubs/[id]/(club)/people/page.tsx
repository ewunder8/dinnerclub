import { redirect } from "next/navigation";
import { sectionHeading } from "@/components/styles";
import { getClubInvite } from "@/lib/club-invite";
import { loadClub, loadPeopleTab } from "@/lib/club-page";
import { getInviteExpiryLabel } from "@/lib/utils";
import InviteBar from "../../InviteBar";
import LeaveClub from "../../LeaveClub";
import Members from "../../Members";

export default async function PeopleTab({ params }: { params: Promise<{ id: string }> }) {
  const { id: clubId } = await params;
  const { supabase, club, userId, isOwner, isMainOwner, canInvite, isNew } = await loadClub(clubId);
  if (isNew) redirect(`/clubs/${clubId}`);
  const [{ members, lately }, invite] = await Promise.all([loadPeopleTab(clubId), getClubInvite(supabase, { clubId, userId, canInvite })]);

  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-3 pb-8 flex flex-col gap-8">
        <Members clubId={clubId} members={members} userId={userId} canEdit={isOwner} />
        {lately.length > 0 && (
          <section className="flex flex-col gap-2">
            <h2 className={sectionHeading}>Lately</h2>
            <ul className="flex flex-col gap-2">
              {lately.map((event) => (
                <li key={`${event.what}${event.when}`} className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{event.what}</span>
                  <span className="shrink-0 text-[15px] text-ink-muted">{event.when}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        {!isMainOwner && <LeaveClub clubId={clubId} clubName={club.name} />}
      </div>
      {invite && <InviteBar token={invite.token} worksUntil={getInviteExpiryLabel(invite.expires_at)} clubId={clubId} clubName={club.name} />}
    </>
  );
}
