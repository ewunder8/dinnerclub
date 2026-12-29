import { notFound, redirect } from "next/navigation";
import { clubDinnerShareUrl, getClubInvite } from "@/lib/club-invite";
import { loadNightPoll } from "@/lib/dinner-nights";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { memberName } from "@/lib/member-name";
import SentView from "./SentView";

export const metadata = { title: "Dinner sent | dinnerclub" };

/** Where a host lands after sending a dinner: share it, and the few extras worth offering. */
export default async function DinnerSentPage(props: { params: Promise<{ id: string; dinnerId: string }> }) {
  const { id: clubId, dinnerId } = await props.params;
  const dinnerPath = `/clubs/${clubId}/dinners/${dinnerId}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(`${dinnerPath}/sent`));

  const [{ data: dinner }, { data: club }, poll, { data: cohosts }] = await Promise.all([
    supabase.from("dinners").select("title, created_by, status, planning_stage, plus_ones_enabled").eq("id", dinnerId).eq("club_id", clubId).maybeSingle(),
    supabase.from("clubs").select("name, emoji, city, color, members_can_invite, club_members ( user_id, role, users ( name, email ) )").eq("id", clubId).maybeSingle(),
    loadNightPoll(supabase, dinnerId),
    supabase.from("dinner_cohosts").select("user_id").eq("dinner_id", dinnerId),
  ]);
  const me = club?.club_members.find((member) => member.user_id === user.id);
  if (!dinner || !club || !me) notFound();

  // Only for whoever sent it, while the nights are open
  if (!poll || dinner.created_by !== user.id || dinner.status !== "polling" || dinner.planning_stage !== "date_voting") redirect(dinnerPath);

  const canInvite = me.role === "owner" || club.members_can_invite;
  const invite = await getClubInvite(supabase, { clubId, userId: user.id, canInvite });

  return (
    <SentView
      dinnerId={dinnerId}
      dinnerPath={dinnerPath}
      club={{ name: club.name, emoji: club.emoji, city: club.city, color: club.color }}
      hostName={memberName(me.users)}
      nights={poll.nights.map((night) => night.date)}
      shareUrl={clubDinnerShareUrl({ clubId, dinnerId, token: invite?.token ?? null })}
      title={dinner.title ?? ""}
      plusOnes={dinner.plus_ones_enabled}
      others={club.club_members.filter((member) => member.user_id !== user.id).map((member) => ({ id: member.user_id, name: memberName(member.users) }))}
      cohostIds={(cohosts ?? []).map((cohost) => cohost.user_id)}
    />
  );
}
