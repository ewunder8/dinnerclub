"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isInviteExpired } from "@/lib/utils";
import { revalidatePath } from "next/cache";
import { sendMemberJoined } from "@/lib/email";
import { runInBackground } from "@/lib/background";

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

  const { data: existing } = await admin
    .from("club_members")
    .select("id")
    .eq("club_id", invite.club_id)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!existing) {
    const { error: joinError } = await admin.from("club_members").insert({
      club_id: invite.club_id,
      user_id: user.id,
      role: "member",
    });
    // 23505 = already a member (e.g. a double click)
    if (joinError && joinError.code !== "23505") throw new Error("Couldn't join the club. Try again.");

    if (!joinError) {
      await admin
        .from("invite_links")
        .update({ used_count: invite.used_count + 1 })
        .eq("id", invite.id);

      runInBackground(sendMemberJoinedNotification({ clubId: invite.club_id, newUserId: user.id }));
    }
  }

  revalidatePath("/dashboard");
  return { clubId: invite.club_id };
}

async function sendMemberJoinedNotification({ clubId, newUserId }: { clubId: string; newUserId: string }) {
  const supabase = await createClient();

  const [{ data: club }, { data: newMember }] = await Promise.all([
    supabase.from("clubs").select("name, owner_id").eq("id", clubId).single(),
    supabase.from("users").select("name").eq("id", newUserId).single(),
  ]);

  if (!club || !newMember) return;

  // Don't notify if the owner joined their own club
  if (club.owner_id === newUserId) return;

  const { data: owner } = await supabase
    .from("users")
    .select("email")
    .eq("id", club.owner_id)
    .single();

  if (!owner?.email) return;

  const clubUrl = `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${clubId}`;
  await sendMemberJoined({
    to: owner.email,
    memberName: newMember.name ?? "Someone",
    clubName: club.name,
    clubUrl,
  });
}
