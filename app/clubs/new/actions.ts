"use server";

import { cleanClubDetails, type ClubDetails } from "@/lib/club-details";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { generateInviteToken, getInviteExpiry } from "@/lib/utils";

const FAILED = "Your club wasn't created. Try again.";

/** Makes the club, its owner and its invite link. If any of them fails, none of them stay. */
export async function createClub(input: ClubDetails): Promise<{ clubId: string } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out. Refresh this page to log in again." };

  const { club, error: problem } = cleanClubDetails(input);
  if (problem !== undefined) return { error: problem };

  const { data: created, error } = await supabase
    .from("clubs")
    .insert({ ...club, vibe: null, frequency: null, owner_id: user.id })
    .select("id")
    .single();
  if (error) {
    console.error("Couldn't create a club:", error.message);
    return { error: FAILED };
  }

  // One after the other: the access rules only let owners make an invite
  const { error: memberError } = await supabase
    .from("club_members")
    .insert({ club_id: created.id, user_id: user.id, role: "owner" });
  const { error: inviteError } = memberError
    ? { error: memberError }
    : await supabase.from("invite_links").insert({
        club_id: created.id, created_by: user.id, status: "active",
        token: generateInviteToken(), expires_at: getInviteExpiry().toISOString(),
      });

  if (inviteError) {
    console.error("Couldn't finish creating a club:", inviteError.message);
    // The access rules don't let people delete clubs themselves. Its members and invites go with it
    const { error: undoError } = await createAdminClient().from("clubs").delete().eq("id", created.id);
    if (undoError) console.error("Couldn't undo a half-made club:", undoError.message);
    return { error: FAILED };
  }
  return { clubId: created.id };
}
