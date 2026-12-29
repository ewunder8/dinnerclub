"use server";

import { cleanClubDetails, isClubName, type ClubDetails } from "@/lib/club-details";
import { NOT_SAVED, visitClub } from "@/lib/club-visit";
import { createAdminClient } from "@/lib/supabase/admin";

type Result = { error?: string };

const MAIN_OWNER_ONLY = "Only the main owner can do that.";

export async function saveClub({ clubId, anyoneCanInvite, spareSeats, ...details }: ClubDetails & {
  clubId: string; anyoneCanInvite: boolean; spareSeats: boolean;
}): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (!visit.isOwner) return { error: "Only owners can change the club." };
  const { club, error: problem } = cleanClubDetails(details, visit.club.emoji);
  if (problem !== undefined) return { error: problem };

  const { data: saved, error } = await visit.supabase
    .from("clubs").update({ ...club, members_can_invite: anyoneCanInvite === true, open_seats_enabled: spareSeats === true }).eq("id", clubId).select("id");
  return error || saved.length === 0 ? { error: NOT_SAVED } : {};
}

/** Everything in the club goes with it. Checked against the typed name, since there's no way back */
export async function deleteClub({ clubId, typed }: { clubId: string; typed: string }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (!visit.isMainOwner) return { error: MAIN_OWNER_ONLY };
  if (!isClubName(typed, visit.club.name)) return { error: "That isn't the club's name." };

  const { error } = await createAdminClient().from("clubs").delete().eq("id", clubId).eq("owner_id", visit.userId);
  if (error) console.error("Couldn't delete a club:", error.message);
  return error ? { error: "The club wasn't deleted. Try again." } : {};
}

/** You become a regular member */
export async function handOver({ clubId, userId: target }: { clubId: string; userId: string }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (!visit.isMainOwner) return { error: MAIN_OWNER_ONLY };
  if (target === visit.userId) return { error: "This club is already yours." };

  // One after the other, new owner first, so a failure partway never leaves the club without one
  const admin = createAdminClient();
  const { data: promoted, error } = await admin.from("club_members").update({ role: "owner" }).eq("club_id", clubId).eq("user_id", target).select("id");
  if (error) return { error: NOT_SAVED };
  if (promoted.length === 0) return { error: "They aren't in this club anymore." };

  const { error: clubError } = await admin.from("clubs").update({ owner_id: target }).eq("id", clubId);
  if (clubError) return { error: NOT_SAVED };

  const { error: roleError } = await admin.from("club_members").update({ role: "member" }).eq("club_id", clubId).eq("user_id", visit.userId);
  // The club has its new owner. The old one is still a co-owner, which the new one can change
  if (roleError) console.error("Couldn't make the old owner a regular member:", roleError.message);
  return {};
}
