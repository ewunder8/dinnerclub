import { notFound, redirect } from "next/navigation";
import { memberName } from "@/lib/member-name";
import { loginPath } from "@/lib/return-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * A one-off dinner for someone who's on its list. Everyone else is sent to its link, or gets
 * "not found". The access rules hide one-offs from their guests, so this checks and then reads
 * with the admin client: only hand people's screens what they may see.
 */
export async function loadOneOff(dinnerId: string, path: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(path));

  const admin = createAdminClient();
  const [{ data: dinner }, { data: cohosts }, { data: rsvps }, { data: invite }, { data: me }] = await Promise.all([
    admin.from("dinners").select("*").eq("id", dinnerId).is("club_id", null).maybeSingle(),
    admin.from("dinner_cohosts").select("user_id").eq("dinner_id", dinnerId),
    admin.from("rsvps").select("user_id, users ( name, email, avatar_url )").eq("dinner_id", dinnerId).order("created_at"),
    admin.from("invite_links").select("token").eq("dinner_id", dinnerId).eq("status", "active").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("users").select("city").eq("id", user.id).maybeSingle(),
  ]);
  if (!dinner) notFound();

  const isHost = dinner.created_by === user.id || !!cohosts?.some((cohost) => cohost.user_id === user.id);
  if (!isHost && !rsvps?.some((rsvp) => rsvp.user_id === user.id)) {
    if (invite) redirect(`/dinners/join/${invite.token}`);
    notFound();
  }

  const people = (rsvps ?? []).map((rsvp) => ({ id: rsvp.user_id, name: memberName(rsvp.users), avatarUrl: rsvp.users?.avatar_url ?? null }));
  // Older dinners don't have their host on the list
  if (dinner.created_by && !people.some((person) => person.id === dinner.created_by)) {
    const { data: host } = await admin.from("users").select("name, email, avatar_url").eq("id", dinner.created_by).maybeSingle();
    if (host) people.unshift({ id: dinner.created_by, name: memberName(host), avatarUrl: host.avatar_url });
  }

  return { admin, dinner, user, isHost, people, token: invite?.token ?? null, city: me?.city ?? null };
}
