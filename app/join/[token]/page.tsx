import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cn, isInviteExpired, getInviteExpiryLabel } from "@/lib/utils";
import { notFound, redirect } from "next/navigation";
import ClubCard, { CardFaces } from "@/components/ClubCard";
import BottomBar from "@/components/BottomBar";
import LinkProblem from "@/components/LinkProblem";
import LogoBar from "@/components/LogoBar";
import { mainButton } from "@/components/styles";
import { loadInvitedClub } from "@/lib/club-link-data";
import { joinCard } from "@/lib/link-card";
import { loginPath } from "@/lib/return-path";

export async function generateMetadata(props: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const club = await loadInvitedClub((await props.params).token);
  if (!club) return {};
  const { title, description } = joinCard(club.name);
  return { title: `${title} | dinnerclub`, description, openGraph: { title, description } };
}

// What people see when they open a club's invite link: /join/abc123
export default async function JoinPage(props: {
  params: Promise<{ token: string }>;
}) {
  const params = await props.params;
  const supabase = await createClient();

  // If already logged in, skip straight to completing the join
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect(`/join/${params.token}/complete`);

  // Use admin client so unauthenticated visitors can see club info
  const admin = createAdminClient();

  // Look up the invite token
  const { data: invite } = await admin
    .from("invite_links")
    .select(`
      *,
      clubs (
        id, name, emoji, city, color,
        club_members (
          users ( id, name, avatar_url )
        )
      )
    `)
    .eq("token", params.token)
    .single();

  // Token doesn't exist
  if (!invite) notFound();

  // Token expired
  if (isInviteExpired(invite.expires_at) || invite.status !== "active") {
    const askForNew = invite.clubs?.name ? ` Ask a member of ${invite.clubs.name} to send you a fresh one.` : "";
    return (
      <LinkProblem
        title="This link has expired"
        message={`Invite links are valid for 30 days.${askForNew}`}
      />
    );
  }

  const club = invite.clubs;
  const members = club?.club_members?.map((m: { users: { name: string } }) => m.users) || [];
  const expiryLabel = getInviteExpiryLabel(invite.expires_at);

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <LogoBar />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-10 flex flex-col gap-5">
        <ClubCard name={club?.name ?? "A dinner club"} emoji={club?.emoji} city={club?.city} color={club?.color} heading="h1" intro="You're invited to join">
          <CardFaces color={club?.color} names={members.map((m: { name: string }) => m.name)}>
            {members.length} {members.length === 1 ? "member" : "members"}
          </CardFaces>
        </ClubCard>
        <p className="text-ink-muted">You&apos;ll make a free account or log in. This invite works until {expiryLabel}.</p>
      </div>
      <BottomBar>
        <a href={loginPath(`/join/${params.token}/complete`, { signup: true })} className={cn(mainButton, "[overflow-wrap:anywhere]")}>Join {club?.name ?? "the club"}</a>
      </BottomBar>
    </main>
  );
}
