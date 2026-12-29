import type { createAdminClient } from "@/lib/supabase/admin";
import { runInBackground } from "@/lib/background";
import { sendMemberJoined } from "@/lib/email";
import { firstName } from "@/lib/member-name";

type AdminClient = ReturnType<typeof createAdminClient>;

/**
 * Adds someone to a club from an invite and tells the club's owner.
 * Both ways of joining (shared link, dashboard invitation) go through here.
 *
 * Needs the admin client, because RLS blocks direct joins. The caller must
 * already have checked that the invite is valid and meant for this person.
 */
export async function joinClubFromInvite(
  admin: AdminClient,
  { invite, clubId, userId }: { invite: { id: string; used_count: number }; clubId: string; userId: string }
): Promise<void> {
  const { data: existing } = await admin
    .from("club_members")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();

  if (existing) return;

  const { error } = await admin.from("club_members").insert({
    club_id: clubId,
    user_id: userId,
    role: "member",
  });

  // 23505 = already a member (a double click, or the link opened twice at once)
  if (error?.code === "23505") return;
  if (error) {
    console.error("Failed to join club", error);
    throw new Error("Couldn't join the club. Try again.");
  }

  await admin
    .from("invite_links")
    .update({ used_count: invite.used_count + 1 })
    .eq("id", invite.id);

  runInBackground(notifyOwner(admin, { clubId, userId }));
}

async function notifyOwner(admin: AdminClient, { clubId, userId }: { clubId: string; userId: string }) {
  const [{ data: club }, { data: newMember }, { count }] = await Promise.all([
    admin.from("clubs").select("name, emoji, color, owner_id").eq("id", clubId).single(),
    admin.from("users").select("name, email").eq("id", userId).single(),
    admin.from("club_members").select("id", { count: "exact", head: true }).eq("club_id", clubId),
  ]);

  // Don't notify owners about themselves
  if (!club || club.owner_id === userId) return;

  const { data: owner } = await admin.from("users").select("email").eq("id", club.owner_id).single();
  if (!owner?.email) return;

  await sendMemberJoined(owner.email, {
    memberName: firstName(newMember),
    club,
    memberCount: count ?? 2,
    url: `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${clubId}`,
  });
}
