import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { isInviteExpired } from "@/lib/utils";

// Called after login/signup when joining via invite link.
// Adds the user to the club and redirects to the club page.
export default async function JoinCompletePage(props: {
  params: Promise<{ token: string }>;
}) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect(`/auth/login?next=/join/${params.token}/complete`);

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

  // Check if already a member
  const { data: existing } = await admin
    .from("club_members")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    // Add them as a member
    const { error: joinError } = await admin.from("club_members").insert({
      club_id: clubId,
      user_id: user.id,
      role: "member",
    });
    // 23505 = already a member (e.g. the link was opened twice at once)
    if (joinError && joinError.code !== "23505") throw new Error("Failed to join club");

    // Increment used_count
    if (!joinError) {
      await admin
        .from("invite_links")
        .update({ used_count: invite.used_count + 1 })
        .eq("id", invite.id);
    }
  }

  redirect(`/clubs/${clubId}`);
}
