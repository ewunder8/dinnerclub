// Reads what a profile shows. For a friend it only counts clubs and dinners you share,
// so it never hints at the others.
import { notFound, redirect } from "next/navigation";
import { rows } from "@/lib/dashboard-data";
import { firstName, memberName } from "@/lib/member-name";
import { beliProfileUrl, dinnerSentence, favorites, usualPicks } from "@/lib/profile";
import { loginPath } from "@/lib/return-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** What they usually pick goes by their latest votes and suggestions */
const RECENT_PICKS = 50;

export type Profile = Awaited<ReturnType<typeof loadProfile>>;

export async function loadProfile(personId: string | null) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(personId ? `/users/${personId}` : "/profile"));
  if (personId === user.id) redirect("/profile");
  const id = personId ?? user.id;
  const mine = id === user.id;

  // The access rules hide people you share no club or dinner with. This has to stay above
  // everything read with the admin client, which would otherwise show anyone.
  const { data: person } = await supabase.from("users").select("id, name, email, avatar_url, city, beli_username").eq("id", id).maybeSingle();
  if (!person) {
    if (mine) redirect("/onboarding");
    notFound();
  }

  const admin = createAdminClient();
  const [{ data: food }, myClubs, theirClubs, answers, mineToo, ratings, votes, suggested] = await Promise.all([
    admin.from("users").select("dietary_restrictions, dietary_public").eq("id", id).maybeSingle(),
    supabase.from("club_members").select("club_id, clubs ( id, name, emoji, color )").eq("user_id", user.id).then(rows),
    mine ? [] : admin.from("club_members").select("club_id").eq("user_id", id).then(rows),
    admin.from("rsvps").select("dinner_id, status").eq("user_id", id).then(rows),
    mine ? [] : admin.from("rsvps").select("dinner_id, status").eq("user_id", user.id).then(rows),
    admin.from("dinner_ratings").select("dinner_id, place_id, overall_score, created_at").eq("user_id", id).then(rows),
    admin.from("votes").select("option_id").eq("user_id", id).order("created_at", { ascending: false }).limit(RECENT_PICKS).then(rows),
    admin.from("poll_options").select("place_id, dinner_id").eq("suggested_by", id).is("removed_at", null).order("created_at", { ascending: false }).limit(RECENT_PICKS).then(rows),
  ]);
  const votedFor = votes.length > 0 ? await admin.from("poll_options").select("place_id, dinner_id").in("id", votes.map((vote) => vote.option_id)).then(rows) : [];
  const dinnerIds = [...new Set([...answers, ...ratings, ...votedFor, ...suggested].map((row) => row.dinner_id))];
  const dinners = dinnerIds.length > 0 ? await admin.from("dinners").select("id, club_id, status").in("id", dinnerIds).then(rows) : [];

  const shared = myClubs.filter((club) => theirClubs.some(({ club_id }) => club_id === club.club_id));
  const myAnswer = (dinnerId: string) => mineToo.find((rsvp) => rsvp.dinner_id === dinnerId)?.status;
  /** Everything about you counts. About a friend, only dinners of clubs you share, and one-offs you're both on */
  const counted = new Map(dinners
    .filter((d) => mine || (d.club_id ? shared.some((club) => club.club_id === d.club_id) : myAnswer(d.id) !== undefined))
    .map((d) => [d.id, d]));

  const came = answers.flatMap(({ dinner_id, status }) => {
    const dinner = counted.get(dinner_id);
    return status === "going" && dinner?.status === "completed" ? [dinner] : [];
  });
  const withClubs = came.filter((dinner) => dinner.club_id);

  const rated = ratings.filter((rating) => counted.has(rating.dinner_id));
  const picked = [...votedFor, ...suggested].filter((option) => counted.has(option.dinner_id)).map((option) => option.place_id);
  const placeIds = [...new Set([...rated.map((rating) => rating.place_id), ...picked])];
  const places = placeIds.length > 0 ? await admin.from("restaurant_cache").select("place_id, name, types, price_level").in("place_id", placeIds).then(rows) : [];
  const place = (placeId: string) => places.find((p) => p.place_id === placeId);

  const name = memberName(person);
  return {
    mine, name,
    firstName: firstName(person),
    avatarUrl: person.avatar_url,
    city: person.city,
    beli: person.beli_username ? beliProfileUrl(person.beli_username) : null,
    sentence: dinnerSentence({
      mine, name: firstName(person),
      clubDinners: withClubs.length,
      oneOffs: came.length - withClubs.length,
      clubs: mine ? new Set(withClubs.map((dinner) => dinner.club_id)).size : shared.length,
      together: came.filter((dinner) => myAnswer(dinner.id) === "going").length,
    }),
    favorites: favorites(rated.flatMap((r) => {
      const found = place(r.place_id);
      return found && r.overall_score ? [{ placeId: r.place_id, name: found.name, score: r.overall_score, at: r.created_at }] : [];
    })),
    picks: usualPicks(picked.flatMap((placeId) => place(placeId) ?? [])),
    /** Theirs only if they show them */
    needs: mine || food?.dietary_public ? food?.dietary_restrictions ?? [] : [],
    showsNeeds: food?.dietary_public ?? true,
    shared: shared.flatMap(({ clubs }) => clubs ?? []),
  };
}
