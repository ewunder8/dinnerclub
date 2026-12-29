"use server";

import { redirect } from "next/navigation";
import { loadOneOffLink } from "@/lib/one-off-link-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * A guest's first answer to a one-off dinner. The access rules only let people in
 * once they're on the list, so this one is saved with the admin client, after
 * checking the link again.
 */
export async function answerOneOffInvite(
  token: string,
  status: "going" | "not_going"
): Promise<{ error: string }> {
  if (status !== "going" && status !== "not_going") return { error: "Pick yes or no." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out. Refresh this page to log in again." };

  const { state, dinnerId } = await loadOneOffLink(token, user.id);
  if (state === "ask" && dinnerId) {
    // Never replaces an answer given a moment ago in another tab
    const { error } = await createAdminClient()
      .from("rsvps")
      .upsert(
        { dinner_id: dinnerId, user_id: user.id, status },
        { onConflict: "dinner_id,user_id", ignoreDuplicates: true }
      );
    if (error) {
      console.error("Couldn't save a one-off answer:", error.message);
      return { error: "Your answer wasn't saved. Try again." };
    }
  } else if (state !== "dinner") {
    return { error: "This dinner isn't taking answers any more. Refresh to see why." };
  }

  redirect(`/dinners/${dinnerId}`);
}
