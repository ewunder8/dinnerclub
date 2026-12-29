"use server";

import { SIGNED_OUT } from "@/lib/dinner-host";
import { cleanOneOff, type OneOffDraft } from "@/lib/one-off-draft";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { generateInviteToken, getInviteExpiry } from "@/lib/utils";

const FAILED = "Your dinner wasn't saved. Try again.";

/** Saves a one-off with its link, and puts the host on the list. If any part fails, none of it stays. */
export async function createOneOff(draft: OneOffDraft): Promise<{ dinnerId: string } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const { dinner: ready, error: problem } = cleanOneOff(draft, new Date());
  if (problem !== undefined) return { error: problem };

  const { data: dinner, error } = await supabase
    .from("dinners")
    .insert({ ...ready, club_id: null, created_by: user.id, planning_stage: "restaurant_voting", voting_open: false, suggestion_mode: "members", poll_min_options: 2, max_suggestions: null })
    .select("id")
    .single();
  if (error) {
    console.error("Couldn't save a one-off:", error.message);
    return { error: FAILED };
  }

  const [invite, answer] = await Promise.all([
    supabase.from("invite_links").insert({
      dinner_id: dinner.id, club_id: null, created_by: user.id, token: generateInviteToken(), expires_at: getInviteExpiry().toISOString(), status: "active",
    }),
    supabase.from("rsvps").insert({ dinner_id: dinner.id, user_id: user.id, status: "going" }),
  ]);
  const failed = invite.error ?? answer.error;
  if (failed) {
    console.error("Couldn't finish saving a one-off:", failed.message);
    // The access rules don't let people delete dinners themselves. Its link and answer go with it
    const { error: undoError } = await createAdminClient().from("dinners").delete().eq("id", dinner.id);
    if (undoError) console.error("Couldn't undo a half-saved dinner:", undoError.message);
    return { error: FAILED };
  }
  return { dinnerId: dinner.id };
}
