import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { Dinner } from "@/lib/supabase/database.types";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export const SIGNED_OUT = "You've been signed out. Refresh this page to log in again.";

export type DinnerVisit = { supabase: ServerClient; userId: string; dinner: Dinner; isHost: boolean };

/**
 * Who's asking, and which dinner. For actions on a dinner page: club members can see
 * their dinners, and guests a one-off they've answered. Everyone else gets "not found".
 * Hosts are whoever made the dinner, and its cohosts.
 */
export async function visitDinner(dinnerId: string): Promise<DinnerVisit | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const [{ data: readable }, { data: cohost }, { data: answer }] = await Promise.all([
    supabase.from("dinners").select("*").eq("id", dinnerId).maybeSingle(),
    supabase.from("dinner_cohosts").select("id").eq("dinner_id", dinnerId).eq("user_id", user.id).maybeSingle(),
    supabase.from("rsvps").select("id").eq("dinner_id", dinnerId).eq("user_id", user.id).maybeSingle(),
  ]);
  // The access rules hide a one-off's own row from its guests, so the checks here let them in
  const dinner = readable ?? (answer || cohost
    ? (await createAdminClient().from("dinners").select("*").eq("id", dinnerId).is("club_id", null).maybeSingle()).data
    : null);
  if (!dinner) return { error: "This dinner isn't there anymore." };
  return { supabase, userId: user.id, dinner, isHost: dinner.created_by === user.id || !!cohost };
}
