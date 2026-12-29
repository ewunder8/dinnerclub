"use server";

import { redirect } from "next/navigation";
import { SIGNED_OUT } from "@/lib/dinner-host";
import { saveOneOffAnswer } from "@/lib/one-off-answer";
import { createClient } from "@/lib/supabase/server";

export async function answerOneOffInvite(token: string, answer: "going" | "not_going"): Promise<{ error: string }> {
  if (answer !== "going" && answer !== "not_going") return { error: "Pick yes or no." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const result = await saveOneOffAnswer(token, user.id, answer);
  if ("error" in result) return result;
  redirect(result.goTo);
}
