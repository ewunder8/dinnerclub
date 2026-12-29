import { redirect } from "next/navigation";
import { saveOneOffAnswer } from "@/lib/one-off-answer";
import { answerFromText, oneOffCompletePath } from "@/lib/one-off-link";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";

/** After signing in: saves the Yes or No they tapped before it, then opens the dinner. */
export default async function OneOffCompletePage(props: { params: Promise<{ token: string }>; searchParams: Promise<{ answer?: string | string[] }> }) {
  const [{ token }, { answer: text }] = await Promise.all([props.params, props.searchParams]);
  const invitePath = `/dinners/join/${encodeURIComponent(token)}`;
  const answer = answerFromText(text);
  if (!answer) redirect(invitePath);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(oneOffCompletePath(token, answer)));

  const result = await saveOneOffAnswer(token, user.id, answer);
  // The invite page says what's wrong, or asks again
  redirect("error" in result ? invitePath : result.goTo);
}
