import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { isInviteExpired } from "@/lib/utils";
import { joinClubFromInvite } from "@/lib/join-club";
import { loginPath } from "@/lib/return-path";

// Called after login/signup when joining via invite link.
// Adds the user to the club and redirects to the club page.
export default async function JoinCompletePage(props: {
  params: Promise<{ token: string }>;
}) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect(loginPath(`/join/${params.token}/complete`));

  // Admin client: RLS hides invites from non-members and blocks direct joins,
  // so the token is validated here before anyone is added.
  const admin = createAdminClient();

  // Look up the invite
  const { data: invite } = await admin
    .from("invite_links")
    .select("id, club_id, expires_at, status, used_count")
    .eq("token", params.token)
    .single();

  if (!invite || invite.status !== "active" || isInviteExpired(invite.expires_at)) {
    redirect("/dashboard?error=invite_expired");
  }

  if (!invite.club_id) redirect("/dashboard?error=invalid_invite");
  const clubId = invite.club_id;

  // Someone who confirmed their email but never finished setting up has no profile
  // yet, and can't be added to a club until they do. Onboarding sends them back here.
  const { data: profile } = await admin.from("users").select("name").eq("id", user.id).maybeSingle();
  if (!profile?.name) {
    redirect(`/onboarding?next=${encodeURIComponent(`/join/${params.token}/complete`)}`);
  }

  await joinClubFromInvite(admin, { invite, clubId, userId: user.id });

  redirect(`/clubs/${clubId}`);
}
