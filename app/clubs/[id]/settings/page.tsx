import { redirect } from "next/navigation";
import { DEFAULT_CLUB_EMOJI } from "@/lib/club-details";
import { loadClub } from "@/lib/club-page";
import { memberName } from "@/lib/member-name";
import ClubSettings from "./ClubSettings";

export const metadata = { title: "Edit your club | dinnerclub" };

export default async function ClubSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: clubId } = await params;
  const { club, userId, isOwner, isMainOwner } = await loadClub(clubId);
  if (!isOwner) redirect(`/clubs/${clubId}`);

  return (
    <ClubSettings
      clubId={clubId}
      now={{
        name: club.name, emoji: club.emoji ?? DEFAULT_CLUB_EMOJI, city: club.city ?? "", color: club.color,
        anyoneCanInvite: club.members_can_invite, spareSeats: club.open_seats_enabled,
      }}
      isMainOwner={isMainOwner}
      others={club.club_members.filter((m) => m.user_id !== userId).map((m) => ({ id: m.user_id, name: memberName(m.users) }))}
    />
  );
}
