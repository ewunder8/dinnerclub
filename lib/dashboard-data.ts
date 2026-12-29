import type { SupabaseClient } from "@supabase/supabase-js";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import type { DashboardClub, DashboardDinner, DashboardInvite, DashboardSeat } from "@/lib/dashboard";
import { countedVoters, hasAnsweredNights } from "@/lib/dashboard";
import { hostFirstName } from "@/lib/dinner-link";
import { dateOnlyToTimestamp, daysUntilTargetDay } from "@/lib/timezone";
import { isInviteExpired } from "@/lib/utils";

type Client = SupabaseClient<Database>;
type AdminClient = ReturnType<typeof createAdminClient>;

export const DINNER_COLUMNS =
  "id, club_id, created_by, title, emoji, status, planning_stage, voting_open, poll_closes_at, target_date, reservation_datetime, timezone, winning_restaurant_place_id, ratings_open_until";
export const ACTIVE = ["polling", "seeking_reservation", "waitlisted", "confirmed"] as const;

type DinnerRow = Pick<
  Database["public"]["Tables"]["dinners"]["Row"],
  | "id" | "club_id" | "created_by" | "title" | "emoji" | "status" | "planning_stage" | "voting_open" | "poll_closes_at"
  | "target_date" | "reservation_datetime" | "timezone" | "winning_restaurant_place_id" | "ratings_open_until"
>;

/** A page with half its dinners missing would look like nothing is planned, so any failed read stops the page. */
export function rows<T>({ data, error }: { data: T[] | null; error: { message: string } | null }): T[] {
  if (error) throw new Error(`Couldn't load your dinners: ${error.message}`);
  return data ?? [];
}

function groupBy<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (k) groups.set(k, [...(groups.get(k) ?? []), item]);
  }
  return groups;
}

/**
 * Everything the dashboard's rules need about one person.
 * The admin client reads only two things the access rules hide: clubs they've
 * been invited to, and one-off dinners they're a guest at.
 */
export async function loadDashboardData({ supabase, admin, user, now }: {
  supabase: Client; admin: AdminClient; user: { id: string; email: string | null }; now: Date;
}): Promise<{ clubs: DashboardClub[]; dinners: DashboardDinner[]; seats: DashboardSeat[]; invites: DashboardInvite[] }> {
  const [memberships, invites, seatRequests, hostedOneOffs, myRsvps] = await Promise.all([
    supabase.from("club_members").select("club_id, clubs ( id, name, emoji, color )").eq("user_id", user.id).then(rows),
    user.email
      ? admin.from("invite_links")
          .select("id, club_id, expires_at, clubs ( name, emoji, color ), users ( name )")
          .eq("invited_email", user.email.toLowerCase().trim())
          .eq("status", "active").then(rows)
      : [],
    supabase.from("open_seat_requests")
      .select("id, open_seats ( id, restaurant_name, reservation_datetime, timezone, club_id )")
      .eq("user_id", user.id).eq("status", "confirmed").then(rows),
    supabase.from("dinners").select(DINNER_COLUMNS).is("club_id", null).eq("created_by", user.id)
      .in("status", [...ACTIVE, "completed"]).then(rows),
    admin.from("rsvps").select("dinner_id").eq("user_id", user.id).then(rows),
  ]);

  const clubRows = memberships.flatMap((m) => (m.clubs ? [m.clubs] : []));
  const clubIds = clubRows.map((c) => c.id);
  const guestAt = myRsvps.map((r) => r.dinner_id).filter((id) => !hostedOneOffs.some((d) => d.id === id));

  const [activeClubDinners, ratable, finished, guestOneOffs, members] = await Promise.all([
    clubIds.length ? supabase.from("dinners").select(DINNER_COLUMNS).in("club_id", clubIds).in("status", [...ACTIVE]).then(rows) : [],
    clubIds.length
      ? supabase.from("dinners").select(DINNER_COLUMNS).in("club_id", clubIds).eq("status", "completed").gt("ratings_open_until", now.toISOString()).then(rows)
      : [],
    clubIds.length
      ? supabase.from("dinners").select("club_id, reservation_datetime, target_date, created_at").in("club_id", clubIds).eq("status", "completed").then(rows)
      : [],
    guestAt.length
      ? admin.from("dinners").select(DINNER_COLUMNS).in("id", guestAt).is("club_id", null).in("status", [...ACTIVE, "completed"]).then(rows)
      : [],
    clubIds.length ? supabase.from("club_members").select("club_id, user_id").in("club_id", clubIds).then(rows) : [],
  ]);

  const dinners = await loadDinnerDetails({
    supabase, admin, userId: user.id, members, now,
    clubDinners: [...activeClubDinners, ...ratable], oneOffs: [...hostedOneOffs, ...guestOneOffs],
  });

  const lastDinner = (clubId: string) =>
    finished.filter((d) => d.club_id === clubId).map((d) => d.reservation_datetime ?? d.target_date ?? d.created_at)
      .sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] ?? null;

  return {
    clubs: clubRows.map((c) => ({ ...c, lastDinner: lastDinner(c.id) })),
    dinners,
    seats: seatRequests.flatMap((r) => {
      // The hand-written types don't know how these two tables are linked
      const s = r.open_seats as unknown as Pick<
        Database["public"]["Tables"]["open_seats"]["Row"], "id" | "club_id" | "restaurant_name" | "reservation_datetime" | "timezone"
      > | null;
      return s ? [{ id: s.id, clubId: s.club_id, restaurantName: s.restaurant_name, at: s.reservation_datetime, timezone: s.timezone }] : [];
    }),
    invites: invites
      .filter((i) => i.club_id && !isInviteExpired(i.expires_at) && !clubIds.includes(i.club_id))
      .map((i) => ({
        id: i.id, clubName: i.clubs?.name ?? "a dinner club", clubEmoji: i.clubs?.emoji ?? null, clubColor: i.clubs?.color ?? null,
        invitedBy: hostFirstName(i.users?.name) ?? "Someone",
      })),
  };
}

/** What the rules need to know about each dinner: who's answered, voted, booking and coming. */
export async function loadDinnerDetails({ supabase, admin, userId, members, clubDinners, oneOffs, now }: {
  supabase: Client; admin: AdminClient; userId: string;
  /** Everyone in the clubs these dinners belong to */
  members: { club_id: string; user_id: string }[];
  clubDinners: DinnerRow[]; oneOffs: DinnerRow[]; now: Date;
}): Promise<DashboardDinner[]> {
  const all = [...clubDinners, ...oneOffs];
  const clubDinnerIds = clubDinners.map((d) => d.id);
  const oneOffIds = oneOffs.map((d) => d.id);
  const allIds = [...clubDinnerIds, ...oneOffIds];
  const placeIds = [...new Set(all.flatMap((d) => d.winning_restaurant_place_id ?? []))];

  const [polls, options, votes, clubRsvps, oneOffRsvps, attempts, cohosts, myRatings, places] = await Promise.all([
    clubDinnerIds.length ? supabase.from("availability_polls").select("id, dinner_id, status").in("dinner_id", clubDinnerIds).then(rows) : [],
    clubDinnerIds.length ? supabase.from("poll_options").select("id, dinner_id").in("dinner_id", clubDinnerIds).is("removed_at", null).then(rows) : [],
    clubDinnerIds.length ? supabase.from("votes").select("dinner_id, user_id, option_id").in("dinner_id", clubDinnerIds).then(rows) : [],
    clubDinnerIds.length ? supabase.from("rsvps").select("dinner_id, user_id, status").in("dinner_id", clubDinnerIds).then(rows) : [],
    oneOffIds.length ? admin.from("rsvps").select("dinner_id, user_id, status").in("dinner_id", oneOffIds).then(rows) : [],
    clubDinnerIds.length
      ? supabase.from("reservation_attempts").select("dinner_id").in("dinner_id", clubDinnerIds).in("status", ["attempting", "waitlisted"]).then(rows)
      : [],
    clubDinnerIds.length ? supabase.from("dinner_cohosts").select("dinner_id").eq("user_id", userId).in("dinner_id", clubDinnerIds).then(rows) : [],
    allIds.length ? supabase.from("dinner_ratings").select("dinner_id").eq("user_id", userId).in("dinner_id", allIds).then(rows) : [],
    placeIds.length ? supabase.from("restaurant_cache").select("place_id, name").in("place_id", placeIds).then(rows) : [],
  ]);

  const pollIds = polls.map((p) => p.id);
  const rsvps = [...clubRsvps, ...oneOffRsvps];
  const goingIds = rsvps.filter((r) => r.status === "going").map((r) => r.user_id);
  const nameIds = [...new Set([...all.flatMap((d) => d.created_by ?? []), ...goingIds])].filter((id) => id !== userId);

  const [pollDates, responses, names] = await Promise.all([
    pollIds.length ? supabase.from("availability_poll_dates").select("id, poll_id, proposed_date").in("poll_id", pollIds).order("proposed_date").then(rows) : [],
    pollIds.length ? supabase.from("availability_responses").select("poll_id, user_id, date_id, none_of_the_above").in("poll_id", pollIds).then(rows) : [],
    // Only people already on a dinner with this person, and only their first names
    nameIds.length ? admin.from("users").select("id, name").in("id", nameIds).then(rows) : [],
  ]);

  const placeNames = new Map(places.map((p) => [p.place_id, p.name]));
  const firstNames = new Map(names.map((n) => [n.id, hostFirstName(n.name)]));
  const membersOf = groupBy(members, (m) => m.club_id);
  const pollOf = new Map(polls.map((p) => [p.dinner_id, p]));
  const datesOf = groupBy(pollDates, (d) => d.poll_id);
  const responsesOf = groupBy(responses, (r) => r.poll_id);
  const optionsOf = groupBy(options, (o) => o.dinner_id);
  const votesOf = groupBy(votes, (v) => v.dinner_id);
  const rsvpsOf = groupBy(rsvps, (r) => r.dinner_id);
  const attemptsOf = groupBy(attempts, (a) => a.dinner_id);
  const cohosting = new Set(cohosts.map((c) => c.dinner_id));
  const ratedIds = new Set(myRatings.map((r) => r.dinner_id));

  const toDinner = (d: DinnerRow): DashboardDinner => {
    const memberIds = (membersOf.get(d.club_id ?? "") ?? []).map((m) => m.user_id);
    const poll = pollOf.get(d.id);
    const dates = poll ? datesOf.get(poll.id) ?? [] : [];
    const nightIds = dates
      .filter((n) => daysUntilTargetDay(dateOnlyToTimestamp(n.proposed_date), d.timezone, now) >= 0)
      .map((n) => n.id);
    const answers = poll ? responsesOf.get(poll.id) ?? [] : [];
    const answered = (id: string) => hasAnsweredNights(answers.filter((r) => r.user_id === id), nightIds);
    const voters = countedVoters(votesOf.get(d.id) ?? [], optionsOf.get(d.id) ?? []);
    const theirRsvps = rsvpsOf.get(d.id) ?? [];
    const closed = !!d.poll_closes_at && new Date(d.poll_closes_at) <= now;
    return {
      id: d.id, clubId: d.club_id, title: d.title, emoji: d.emoji, status: d.status,
      // Older dinners never had a poll for their nights, whatever their stage says
      stage: !poll && d.club_id && d.planning_stage === "date_voting" ? "restaurant_voting" : d.planning_stage,
      targetDate: d.target_date, reservationAt: d.reservation_datetime, timezone: d.timezone,
      placeName: d.winning_restaurant_place_id ? placeNames.get(d.winning_restaurant_place_id) ?? "The place you picked" : null,
      hostName: firstNames.get(d.created_by ?? "") ?? null,
      isHost: d.created_by === userId || cohosting.has(d.id),
      myAnswer: theirRsvps.find((r) => r.user_id === userId)?.status ?? null,
      going: theirRsvps.filter((r) => r.status === "going" && r.user_id !== userId).map((r) => firstNames.get(r.user_id) ?? "Someone"),
      nights: dates.map((n) => n.proposed_date),
      nightsOpen: poll?.status === "open",
      answeredNights: answered(userId),
      stillToAnswer: memberIds.filter((id) => !answered(id)).length,
      placeCount: (optionsOf.get(d.id) ?? []).length,
      // Dinners with a poll for their nights vote as soon as the night is set; older ones wait for the host to open it
      voteOpen: !closed && (poll ? d.planning_stage === "restaurant_voting" : d.voting_open),
      voted: voters.has(userId),
      stillToVote: memberIds.filter((id) => !voters.has(id)).length,
      peopleBooking: (attemptsOf.get(d.id) ?? []).length,
      ratingsOpenUntil: d.ratings_open_until,
      rated: ratedIds.has(d.id),
    };
  };

  return all.map(toDinner);
}
