import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import { isInviteExpired } from "@/lib/utils";
import { joinClubFromInvite } from "@/lib/join-club";
import { dinnerLinkPath, joinCompletePath } from "@/lib/dinner-link";
import { loadNightPoll, saveNightAnswers } from "@/lib/dinner-nights";
import { answersFromText, type NightAnswers } from "@/lib/nights";
import { loginPath } from "@/lib/return-path";

// Called after login/signup when joining via invite link.
// Adds the user to the club and redirects to the club page, or with ?dinner= to that dinner.
export default async function JoinCompletePage(props: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ dinner?: string | string[]; answers?: string | string[] }>;
}) {
  const [params, { dinner, answers: rawAnswers }] = await Promise.all([props.params, props.searchParams]);

  // What they answered before joining
  const answers = answersFromText(typeof rawAnswers === "string" ? rawAnswers : null);

  // The dinner link checks who's asking and sends members on to the dinner,
  // or explains what's wrong, so everything about the dinner is left to it.
  const dinnerLink = typeof dinner === "string" ? dinnerLinkPath(params.token, dinner) : null;
  const thisPage = typeof dinner === "string"
    ? joinCompletePath(params.token, dinner, answers)
    : `/join/${params.token}/complete`;

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect(loginPath(thisPage));

  // Admin client: RLS hides invites from non-members and blocks direct joins,
  // so the token is validated here before anyone is added.
  const admin = createAdminClient();

  // Look up the invite
  const { data: invite } = await admin
    .from("invite_links")
    .select("id, club_id, expires_at, status, used_count")
    .eq("token", params.token)
    .single();

  if (!invite || invite.status !== "active" || isInviteExpired(invite.expires_at)) {
    redirect(dinnerLink ?? "/dashboard?error=invite_expired");
  }

  if (!invite.club_id) redirect("/dashboard?error=invalid_invite");
  const clubId = invite.club_id;

  // Someone who confirmed their email but never finished setting up has no profile
  // yet, and can't be added to a club until they do. Onboarding sends them back here.
  const { data: profile } = await admin.from("users").select("name").eq("id", user.id).maybeSingle();
  if (!profile?.name) {
    redirect(`/onboarding?next=${encodeURIComponent(thisPage)}`);
  }

  await joinClubFromInvite(admin, { invite, clubId, userId: user.id });

  if (typeof dinner === "string") await saveEarlyAnswers(admin, { dinnerId: dinner, clubId, userId: user.id, answers });

  redirect(dinnerLink ?? `/clubs/${clubId}`);
}

/** Never stops anyone from joining: if the night is set by now, or saving fails, the dinner page takes it from there. */
async function saveEarlyAnswers(
  admin: ReturnType<typeof createAdminClient>,
  { dinnerId, clubId, userId, answers }: { dinnerId: string; clubId: string; userId: string; answers: NightAnswers }
): Promise<void> {
  if (Object.keys(answers).length === 0) return;
  // The invite is only good for its own club's dinners
  const { data: dinner } = await admin
    .from("dinners")
    .select("id")
    .eq("id", dinnerId)
    .eq("club_id", clubId)
    .eq("status", "polling")
    .eq("planning_stage", "date_voting")
    .maybeSingle();
  const poll = dinner && (await loadNightPoll(admin, dinner.id));
  if (!poll) return;
  const { error } = await saveNightAnswers(admin, { poll, userId, answers, keep: true });
  if (error) console.error("Couldn't save answers given before joining:", error);
}
