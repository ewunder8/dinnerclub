import type { createClient } from "@/lib/supabase/server";
import { dinnerLinkPath, inviteNeedsRenewal } from "@/lib/dinner-link";
import { generateInviteToken, getInviteExpiry } from "@/lib/utils";

type ServerClient = Awaited<ReturnType<typeof createClient>>;
type ClubInvite = { token: string; expires_at: string };

/**
 * The club's current invite, making a new one if there's none or it's about to
 * expire. An older invite stays active, so links already sent keep working.
 * Null for people who can't invite to this club (also enforced by RLS).
 */
export async function getClubInvite(
  supabase: ServerClient,
  { clubId, userId, canInvite }: { clubId: string; userId: string; canInvite: boolean }
): Promise<ClubInvite | null> {
  if (!canInvite) return null;

  const now = new Date();
  const { data: current } = await supabase
    .from("invite_links")
    .select("token, expires_at")
    .eq("club_id", clubId)
    .eq("status", "active")
    .gt("expires_at", now.toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (current && !inviteNeedsRenewal(current.expires_at, now)) return current;

  const fresh = { token: generateInviteToken(), expires_at: getInviteExpiry().toISOString() };
  const { error } = await supabase
    .from("invite_links")
    .insert({ club_id: clubId, created_by: userId, status: "active", ...fresh });

  if (error) {
    console.error("Failed to create club invite", error);
    return current;
  }
  return fresh;
}

/**
 * Address to share for a club dinner. With an invite token, friends can open it
 * and join the club. Without one it only works for people already in the club.
 */
export function clubDinnerShareUrl({
  clubId,
  dinnerId,
  token,
}: {
  clubId: string;
  dinnerId: string;
  token: string | null;
}): string {
  const path = token ? dinnerLinkPath(token, dinnerId) : `/clubs/${clubId}/dinners/${dinnerId}`;
  return `${process.env.NEXT_PUBLIC_APP_URL ?? ""}${path}`;
}
