import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { getClubInvite } from "@/lib/club-invite";
import CreateDinnerForm from "./CreateDinnerForm";

export default async function NewDinnerPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  // Fetch club + membership role + member names
  const { data: club } = await supabase
    .from("clubs")
    .select(`
      id, name, emoji, city, members_can_invite,
      club_members ( user_id, role, users ( id, name, email ) )
    `)
    .eq("id", params.id)
    .single();

  if (!club) notFound();

  const membership = club.club_members.find(
    (m: { user_id: string; role: string }) => m.user_id === user.id
  );

  // Any club member can create a dinner
  if (!membership) notFound();

  // Other members (excluding self) available as cohosts
  const clubMembers = club.club_members
    .filter((m: { user_id: string }) => m.user_id !== user.id)
    .map((m: { user_id: string; users: { id: string; name: string | null; email: string } }) => ({
      userId: m.user_id,
      name: m.users?.name || m.users?.email?.split("@")[0] || "Member",
    }));

  // So friends outside the club can open the dinner link and join
  const canInvite = membership.role === "owner" || club.members_can_invite;
  const invite = await getClubInvite(supabase, { clubId: club.id, userId: user.id, canInvite });

  return (
    <CreateDinnerForm
      clubId={club.id}
      clubName={club.name}
      clubEmoji={club.emoji}
      clubCity={club.city}
      clubMembers={clubMembers}
      inviteToken={invite?.token ?? null}
    />
  );
}
