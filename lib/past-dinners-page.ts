import { redirect } from "next/navigation";
import { rows } from "@/lib/dashboard-data";
import { firstName } from "@/lib/member-name";
import { PAST_COLUMNS, loadPastDinners } from "@/lib/past-dinners";
import { loginPath } from "@/lib/return-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Every finished dinner of someone's clubs, and the one-offs they went to or made. */
export async function loadEveryPastDinner() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/discover"));

  const [memberships, mine, made] = await Promise.all([
    supabase.from("club_members").select("club_id, clubs ( id, name, emoji, color )").eq("user_id", user.id).then(rows),
    supabase.from("rsvps").select("dinner_id").eq("user_id", user.id).eq("status", "going").then(rows),
    supabase.from("dinners").select("id").is("club_id", null).eq("created_by", user.id).eq("status", "completed").then(rows),
  ]);
  const clubs = memberships.flatMap((membership) => membership.clubs ?? []);
  const clubIds = clubs.map((club) => club.id);
  const oneOffIds = [...new Set([...mine.map((rsvp) => rsvp.dinner_id), ...made.map((dinner) => dinner.id)])];

  // The access rules hide one-offs from their guests. The ids above are only dinners this person is on
  const admin = createAdminClient();
  const [clubDinners, oneOffs] = await Promise.all([
    clubIds.length > 0 ? supabase.from("dinners").select(PAST_COLUMNS).in("club_id", clubIds).eq("status", "completed").then(rows) : [],
    oneOffIds.length > 0 ? admin.from("dinners").select(PAST_COLUMNS).in("id", oneOffIds).is("club_id", null).eq("status", "completed").then(rows) : [],
  ]);
  const now = new Date();
  const loaded = await Promise.all([loadPastDinners(supabase, clubDinners, now), loadPastDinners(admin, oneOffs, now)]);
  const dinners = loaded.flat().sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  // Only people this person may see: the access rules leave out everyone else
  const people = [...new Set(dinners.flatMap((d) => [...d.going, ...d.voters, ...(d.pickedBy ? [d.pickedBy] : [])]))];
  const users = people.length > 0 ? await supabase.from("users").select("id, name, email").in("id", people).then(rows) : [];

  return { userId: user.id, clubs, dinners, names: Object.fromEntries(users.map((person) => [person.id, firstName(person)])) };
}
