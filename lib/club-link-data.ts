import { createAdminClient } from "@/lib/supabase/admin";
import { isInviteExpired } from "@/lib/utils";

/** What a stranger may see of a club from its invite link. Null once the link has ended. */
export async function loadInvitedClub(token: string) {
  const { data } = await createAdminClient()
    .from("invite_links")
    .select("status, expires_at, clubs ( name, emoji, city, color )")
    .eq("token", token)
    .maybeSingle();
  return data?.clubs && data.status === "active" && !isInviteExpired(data.expires_at) ? data.clubs : null;
}
