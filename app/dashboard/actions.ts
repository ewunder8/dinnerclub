"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isInviteExpired } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { joinClubFromInvite } from "@/lib/join-club";

export async function acceptInvite(inviteId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Admin client: RLS hides invites from non-members and blocks direct joins,
  // so the invite is validated here before anyone is added.
  const admin = createAdminClient();

  const { data: invite } = await admin
    .from("invite_links")
    .select("id, club_id, expires_at, status, used_count, invited_email")
    .eq("id", inviteId)
    .single();

  if (!invite || invite.status !== "active" || isInviteExpired(invite.expires_at)) {
    throw new Error("This invite is no longer valid.");
  }

  if (!invite.club_id) throw new Error("This is not a club invite.");

  // Accepting by id (no token) is only for the person the invite was emailed to
  const userEmail = user.email?.toLowerCase().trim();
  if (!userEmail || invite.invited_email?.toLowerCase().trim() !== userEmail) {
    throw new Error("This invite is no longer valid.");
  }

  await joinClubFromInvite(admin, { invite, clubId: invite.club_id, userId: user.id });

  revalidatePath("/dashboard");
  return { clubId: invite.club_id };
}
