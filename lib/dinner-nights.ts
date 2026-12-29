import type { SupabaseClient } from "@supabase/supabase-js";
import { rowsToSave } from "@/lib/nights";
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

/**
 * Saves someone's answers for the nights that were offered.
 * `keep` leaves alone what they already answered, for answers given before joining.
 */
export async function saveNightAnswers(
  supabase: SupabaseClient<Database>,
  { poll, userId, answers, keep = false }: { poll: NightPoll; userId: string; answers: unknown; keep?: boolean }
): Promise<{ error?: string }> {
  const rows = rowsToSave(answers, poll.nights);
  if (rows.length === 0) return {};
  const saidNone = () => supabase.from("availability_responses").select("id").eq("poll_id", poll.id).eq("user_id", userId).eq("none_of_the_above", true);

  if (keep && (await saidNone()).data?.length) return {};

  const { error } = await supabase
    .from("availability_responses")
    .upsert(
      rows.map((row) => ({ ...row, poll_id: poll.id, user_id: userId, none_of_the_above: false })),
      { onConflict: "poll_id,user_id,date_id", ignoreDuplicates: keep }
    );
  if (error) return { error: error.message };

  // "None of these" used to be a row of its own. An answer replaces it
  if (!keep) await supabase.from("availability_responses").delete().eq("poll_id", poll.id).eq("user_id", userId).eq("none_of_the_above", true);
  return {};
}
