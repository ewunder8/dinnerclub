import { createClient } from "@/lib/supabase/server";
import { SIGNED_OUT } from "@/lib/dinner-host";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export const NOT_SAVED = "That wasn't saved. Try again.";
const NOT_THERE = "This club isn't there anymore.";

export type ClubVisit = {
  supabase: ServerClient;
  userId: string;
  club: { id: string; name: string; emoji: string | null; owner_id: string; members_can_invite: boolean; open_seats_enabled: boolean };
  /** Owners and co-owners */
  isOwner: boolean;
  /** There's only one, and only they can hand the club over or delete it */
  isMainOwner: boolean;
};

/** Who's asking, and which club. Start every club action with it: people outside the club get "not there". */
export async function visitClub(clubId: string): Promise<ClubVisit | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const [{ data: club, error }, { data: me, error: memberError }] = await Promise.all([
    supabase.from("clubs").select("id, name, emoji, owner_id, members_can_invite, open_seats_enabled").eq("id", clubId).maybeSingle(),
    supabase.from("club_members").select("role").eq("club_id", clubId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (error || memberError) return { error: NOT_SAVED };
  if (!club || !me) return { error: NOT_THERE };
  return { supabase, userId: user.id, club, isOwner: me.role === "owner", isMainOwner: club.owner_id === user.id };
}
