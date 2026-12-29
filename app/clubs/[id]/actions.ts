"use server";

import { NOT_SAVED, visitClub } from "@/lib/club-visit";
import { SIGNED_OUT } from "@/lib/dinner-host";
import { sendInviteToClub } from "@/lib/email";
import { firstName } from "@/lib/member-name";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { generateInviteToken, getInviteExpiry, getInviteExpiryLabel } from "@/lib/utils";

type Result = { error?: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function emailInvite({ to, token }: { to: string; token: string }): Promise<Result> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const email = to.toLowerCase().trim();
  if (email.length > 254 || !EMAIL_REGEX.test(email)) return { error: "That email address doesn't look right." };

  // The token must be an active, unexpired club invite
  const { data: invite } = await supabase.from("invite_links").select("club_id, expires_at, status").eq("token", token).maybeSingle();
  if (!invite?.club_id || invite.status !== "active" || new Date(invite.expires_at) < new Date()) {
    return { error: "This invite link stopped working. Refresh the page for the new one." };
  }
  const visit = await visitClub(invite.club_id);
  if ("error" in visit) return visit;
  if (!visit.isOwner && !visit.club.members_can_invite) return { error: "Only owners can invite people to this club." };

  // Everything in the email comes from the database, never from the browser
  const [{ data: club }, { data: inviter }, { count }] = await Promise.all([
    supabase.from("clubs").select("name, emoji, city, color").eq("id", invite.club_id).single(),
    supabase.from("users").select("name, email").eq("id", user.id).single(),
    supabase.from("club_members").select("id", { count: "exact", head: true }).eq("club_id", invite.club_id),
  ]);
  if (!club) return { error: NOT_SAVED };

  // Puts the invite on their dashboard too
  const { error: noteError } = await supabase.from("invite_links").update({ invited_email: email }).eq("token", token);
  if (noteError) console.error("Couldn't note who was invited:", noteError.message);

  try {
    await sendInviteToClub(email, {
      inviterName: firstName(inviter),
      club,
      memberCount: count ?? 1,
      city: club.city,
      worksUntil: getInviteExpiryLabel(invite.expires_at),
      url: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app"}/join/${token}`,
    });
  } catch (error) {
    console.error("Couldn't send a club invite:", error);
    return { error: "It wasn't sent. Check the address, then try again." };
  }
  return {};
}

/** Turns every link to this club off, and makes a new one */
export async function refreshInviteLink(clubId: string): Promise<{ token: string; expiresAt: string; error?: undefined } | { error: string }> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  const { supabase, userId, club, isOwner } = visit;
  if (!isOwner && !club.members_can_invite) return { error: "Only owners can do that in this club." };

  const { error: offError } = await supabase.from("invite_links").update({ status: "revoked" }).eq("club_id", clubId).eq("status", "active");
  if (offError) return { error: "Couldn't make a new link. The old one still works. Try again." };

  const token = generateInviteToken();
  const expiresAt = getInviteExpiry().toISOString();
  const { error } = await supabase.from("invite_links").insert({ club_id: clubId, created_by: userId, token, expires_at: expiresAt, status: "active" });
  // Opening the club's page makes one, if this didn't
  return error ? { error: "The old link is off, but the new one wasn't made. Refresh this page." } : { token, expiresAt };
}

/** Makes someone an owner too, or a regular member again. Nobody can change the main owner */
export async function setOwner({ clubId, userId: target, owner }: { clubId: string; userId: string; owner: boolean }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (!visit.isOwner) return { error: "Only owners can do that." };
  if (target === visit.userId) return { error: "Another owner has to change that for you." };
  if (target === visit.club.owner_id) return { error: "Nobody can change the main owner." };

  // The access rules don't let anyone change roles from the browser
  const { data: changed, error } = await createAdminClient()
    .from("club_members").update({ role: owner ? "owner" : "member" }).eq("club_id", clubId).eq("user_id", target).select("id");
  if (error) return { error: NOT_SAVED };
  return changed.length > 0 ? {} : { error: "They aren't in this club anymore." };
}

export async function removeMember({ clubId, userId: target }: { clubId: string; userId: string }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (!visit.isOwner) return { error: "Only owners can do that." };
  if (target === visit.club.owner_id) return { error: "Nobody can remove the main owner." };
  const { error } = await visit.supabase.from("club_members").delete().eq("club_id", clubId).eq("user_id", target);
  return error ? { error: NOT_SAVED } : {};
}

export async function leaveClub({ clubId }: { clubId: string }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  if (visit.isMainOwner) return { error: "Hand the club to someone else first. That's in Edit." };
  const { error } = await visit.supabase.from("club_members").delete().eq("club_id", clubId).eq("user_id", visit.userId);
  return error ? { error: NOT_SAVED } : {};
}
