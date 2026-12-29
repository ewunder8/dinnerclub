import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getInitials, isInviteExpired, getInviteExpiryLabel } from "@/lib/utils";
import { notFound, redirect } from "next/navigation";
import ClubCard from "@/components/ClubCard";
import LinkProblem from "@/components/LinkProblem";
import { clubColors } from "@/lib/club-colors";
import { loginPath } from "@/lib/return-path";

// This page is what people see when they click an invite link
// foodclub.app/join/abc123
// Shows club preview and CTA to join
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
        emoji="⏰"
        title="This link has expired"
        message={`Invite links are valid for 30 days.${askForNew}`}
      />
    );
  }

  const club = invite.clubs;
  const members = club?.club_members?.map((m: { users: { name: string } }) => m.users) || [];
  const colors = clubColors(club?.color);
  const expiryLabel = getInviteExpiryLabel(invite.expires_at);

  return (
    <main className="min-h-screen bg-slate flex flex-col items-center justify-center p-6">
      {/* Logo */}
      <p className="font-sans text-xl font-extrabold text-white/40 mb-12">
        dinner<span className="text-citrus">club</span>
      </p>

      <div className="w-full max-w-md bg-surface rounded-3xl overflow-hidden shadow-2xl">
        <div className="p-5 pb-0">
          <ClubCard name={club?.name ?? "A dinner club"} emoji={club?.emoji} city={club?.city} color={club?.color} heading="h1" intro="You've been invited to join">
            <div className="flex items-center gap-1">
              {members.slice(0, 5).map((member: { name: string }, i: number) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
                  style={{ background: colors.face, color: colors.faceText }}
                >
                  {getInitials(member.name)}
                </span>
              ))}
              <span className="text-sm ml-2" style={{ color: colors.smallText }}>
                {members.length} {members.length === 1 ? "member" : "members"}
              </span>
            </div>
          </ClubCard>
        </div>

        {/* Card body */}
        <div className="p-8">
          <a
            href={loginPath(`/join/${params.token}/complete`, { signup: true })}
            className="block w-full bg-slate text-white text-center font-bold py-4 rounded-xl hover:bg-slate-light transition-colors mb-3"
          >
            Join {club?.name} →
          </a>
          <p className="text-ink-muted text-xs text-center">
            You&apos;ll create a free account or log in. Takes 30 seconds.
          </p>
        </div>
      </div>

      {/* Expiry */}
      <p className="text-white/80 text-xs mt-6">Valid until {expiryLabel}</p>
    </main>
  );
}
