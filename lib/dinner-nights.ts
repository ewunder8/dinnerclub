import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

export type NightPoll = { id: string; nights: { id: string; date: string }[] };

/** The nights offered for a club dinner, in order. Null for dinners made before nights were polled. */
export async function loadNightPoll(supabase: SupabaseClient<Database>, dinnerId: string): Promise<NightPoll | null> {
  const { data: poll } = await supabase.from("availability_polls").select("id").eq("dinner_id", dinnerId).maybeSingle();
  if (!poll) return null;
  const { data: dates } = await supabase
    .from("availability_poll_dates")
    .select("id, proposed_date")
    .eq("poll_id", poll.id)
    .order("proposed_date");
  return { id: poll.id, nights: (dates ?? []).map((date) => ({ id: date.id, date: date.proposed_date })) };
}
