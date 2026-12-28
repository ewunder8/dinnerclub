"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";

// Co-owners also have role "owner", so clubs.owner_id decides who the main owner is
async function isMainOwner(admin: ReturnType<typeof createAdminClient>, clubId: string, userId: string): Promise<boolean> {
  const { data: club } = await admin.from("clubs").select("owner_id").eq("id", clubId).single();
  return club?.owner_id === userId;
}

export async function deleteClub(clubId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const admin = createAdminClient();
  if (!(await isMainOwner(admin, clubId, user.id))) throw new Error("Not authorized");

  const { error } = await admin.from("clubs").delete().eq("id", clubId);
  if (error) throw new Error("Failed to delete club");

  redirect("/dashboard");
}

export async function transferOwnership(clubId: string, newOwnerUserId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (newOwnerUserId === user.id) throw new Error("You already own this club");

  const admin = createAdminClient();
  if (!(await isMainOwner(admin, clubId, user.id))) throw new Error("Not authorized");

  // Promote first, so a failure partway never leaves the club without an owner
  const { data: promoted, error: promoteError } = await admin
    .from("club_members")
    .update({ role: "owner" })
    .eq("club_id", clubId)
    .eq("user_id", newOwnerUserId)
    .select("id");
  if (promoteError) throw new Error("Failed to promote new owner");
  if (!promoted?.length) throw new Error("They need to be a member of the club first");

  const { error: clubError } = await admin
    .from("clubs")
    .update({ owner_id: newOwnerUserId })
    .eq("id", clubId);
  if (clubError) throw new Error("Failed to transfer the club");

  const { error: demoteError } = await admin
    .from("club_members")
    .update({ role: "member" })
    .eq("club_id", clubId)
    .eq("user_id", user.id);
  if (demoteError) throw new Error("Failed to update your role");
}
