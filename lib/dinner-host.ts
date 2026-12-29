import { createClient } from "@/lib/supabase/server";
import type { Dinner } from "@/lib/supabase/database.types";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export const SIGNED_OUT = "You've been signed out. Refresh this page to log in again.";

export type DinnerVisit = { supabase: ServerClient; userId: string; dinner: Dinner; isHost: boolean };

/**
 * Who's asking, and which dinner. For actions on a dinner page: the access rules
 * only let club members (or a one-off's guests) read it, so everyone else gets "not found".
 * Hosts are whoever made the dinner, and its cohosts.
 */
export async function visitDinner(dinnerId: string): Promise<DinnerVisit | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const [{ data: dinner }, { data: cohost }] = await Promise.all([
    supabase.from("dinners").select("*").eq("id", dinnerId).maybeSingle(),
    supabase.from("dinner_cohosts").select("id").eq("dinner_id", dinnerId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (!dinner) return { error: "This dinner isn't there anymore." };
  return { supabase, userId: user.id, dinner, isHost: dinner.created_by === user.id || !!cohost };
}
