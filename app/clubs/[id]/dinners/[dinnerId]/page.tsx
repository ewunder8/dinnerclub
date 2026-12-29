import { notFound, redirect } from "next/navigation";
import DinnerView from "@/components/dinner/DinnerView";
import LinkProblem from "@/components/LinkProblem";
import { clubDinnerShareUrl, getClubInvite } from "@/lib/club-invite";
import { loadNightPoll } from "@/lib/dinner-nights";
import { arrivingFrom, loadDinnerPage } from "@/lib/dinner-page";
import { hostedBy, memberName } from "@/lib/member-name";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import PlanningDinner from "./PlanningDinner";

type Props = {
  params: Promise<{ id: string; dinnerId: string }>;
  /** From links in emails: see arrivingFrom() */
  searchParams: Promise<{ calendar?: string; answer?: string; stars?: string }>;
};

export default async function DinnerPage(props: Props) {
  const [{ id: clubId, dinnerId }, search] = await Promise.all([props.params, props.searchParams]);
  const path = `/clubs/${clubId}/dinners/${dinnerId}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    const query = new URLSearchParams(Object.entries(search).filter(([, value]) => typeof value === "string")).toString();
    redirect(loginPath(query ? `${path}?${query}` : path));
  }

  const { data: membership } = await supabase.from("club_members").select("role").eq("club_id", clubId).eq("user_id", user.id).maybeSingle();
  // Same screen whether or not the club exists, so it gives nothing away
  if (!membership) {
    return (
      <LinkProblem
        emoji="🔒"
        title="You need an invite to see this dinner."
        message="Ask whoever sent it for an invite link."
        action={{ href: "/dashboard", label: "Go to your dashboard" }}
      />
    );
  }

  const [{ data: dinner }, { data: cohosts }, { data: club }] = await Promise.all([
    supabase.from("dinners").select("*").eq("id", dinnerId).eq("club_id", clubId).maybeSingle(),
    supabase.from("dinner_cohosts").select("user_id").eq("dinner_id", dinnerId),
    supabase
      .from("clubs")
      .select("name, emoji, city, color, members_can_invite, club_members ( user_id, users ( name, email, avatar_url ) )")
      .eq("id", clubId)
      .single(),
  ]);
  if (!dinner || !club) notFound();

  // A vote with a deadline closes by itself
  if (dinner.voting_open && dinner.poll_closes_at && new Date(dinner.poll_closes_at) <= new Date()) {
    await supabase.from("dinners").update({ voting_open: false }).eq("id", dinner.id);
    dinner.voting_open = false;
  }

  const isOwner = membership.role === "owner";
  const isHost = dinner.created_by === user.id || !!cohosts?.some((cohost) => cohost.user_id === user.id);
  const canCancel = isOwner || dinner.created_by === user.id;
  const isOver = dinner.status === "cancelled" || dinner.status === "completed";

  // Friends outside the club can join from this link, when this person may invite them
  const invite = isOver ? null : await getClubInvite(supabase, { clubId, userId: user.id, canInvite: isOwner || club.members_can_invite });
  const shareUrl = clubDinnerShareUrl({ clubId, dinnerId, token: invite?.token ?? null });

  if (!isOver && dinner.status !== "confirmed" && dinner.planning_stage !== "winner") {
    const poll = dinner.planning_stage === "date_voting" ? await loadNightPoll(supabase, dinner.id) : null;
    // Picking a night without any nights to pick from: only a dinner from before those existed
    if (dinner.planning_stage === "date_voting" && !poll) {
      return (
        <LinkProblem
          emoji="🍽️"
          title="This dinner can't be opened anymore."
          message="It was started before dinners worked the way they do now. Plan a new one with your club."
          action={{ href: `/clubs/${clubId}`, label: "Go to your club" }}
        />
      );
    }
    return <PlanningDinner supabase={supabase} dinner={dinner} poll={poll} clubId={clubId} userId={user.id} isHost={isHost} canCancel={canCancel} shareUrl={shareUrl} />;
  }

  const people = club.club_members.map((m) => ({ id: m.user_id, name: memberName(m.users), avatarUrl: m.users?.avatar_url ?? null }));
  const hosts = [dinner.created_by, ...(cohosts ?? []).map((c) => c.user_id)].flatMap((id) => people.find((person) => person.id === id) ?? []);

  const page = await loadDinnerPage({
    supabase, dinner, userId: user.id, isHost, people,
    title: dinner.title ?? "Dinner",
    card: { name: club.name, emoji: club.emoji, about: hostedBy(hosts, user.id) ?? club.city, color: club.color },
    paths: {
      dinner: path,
      back: `/clubs/${clubId}`,
      edit: !isOver && (isHost || canCancel) ? `${path}/edit` : null,
      plan: `/clubs/${clubId}/dinners/new`,
    },
    shareUrl,
  });
  // A new stage starts the screen afresh, so a panel from the last one doesn't linger
  return <DinnerView key={page.stage.moment} dinner={page} arriving={arrivingFrom(search)} />;
}
