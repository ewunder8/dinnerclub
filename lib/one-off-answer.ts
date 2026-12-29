import type { OneOffAnswer } from "@/lib/one-off-link";
import { oneOffCompletePath } from "@/lib/one-off-link";
import { loadOneOffLink } from "@/lib/one-off-link-data";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A guest's first answer to a one-off dinner. The access rules only let people in once
 * they're on the list, so it's saved with the admin client, after checking the link again.
 * Never replaces an answer they already gave. Returns where to go next.
 */
export async function saveOneOffAnswer(token: string, userId: string, answer: OneOffAnswer): Promise<{ goTo: string } | { error: string }> {
  const { state, dinnerId } = await loadOneOffLink(token, userId);
  if (state === "dinner") return { goTo: `/dinners/${dinnerId}` };
  if (state !== "ask" || !dinnerId) return { error: "This dinner isn't taking answers anymore. Refresh to see why." };

  const admin = createAdminClient();
  // Someone who hasn't finished setting up can't be on a list yet. Setting up sends them back
  const { data: profile } = await admin.from("users").select("name").eq("id", userId).maybeSingle();
  if (!profile?.name) return { goTo: `/onboarding?next=${encodeURIComponent(oneOffCompletePath(token, answer))}` };

  const { error } = await admin
    .from("rsvps")
    .upsert({ dinner_id: dinnerId, user_id: userId, status: answer }, { onConflict: "dinner_id,user_id", ignoreDuplicates: true });
  if (error) {
    console.error("Couldn't save a one-off answer:", error.message);
    return { error: "Your answer wasn't saved. Try again." };
  }
  return { goTo: `/dinners/${dinnerId}` };
}
