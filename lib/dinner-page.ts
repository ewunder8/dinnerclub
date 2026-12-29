// Everything the dinner page shows once a place is picked. Club dinners and one-offs both use it.
import { dinnerEvent, type CalendarEvent } from "@/lib/calendar";
import { countChangeEmails } from "@/lib/dinner-emails";
import { bookingStatus, daysUntilDinner, dinnerStage, dinnerTime, seatsProblem, type DinnerDates, type DinnerStage } from "@/lib/dinner-stage";
import { currentNight } from "@/lib/dinner-changes";
import { memberName } from "@/lib/member-name";
import { formatNight, todayIn } from "@/lib/nights";
import { shortAddress, type Place } from "@/lib/place-text";
import { ratingResults, type RatingAnswers, type RatingResults } from "@/lib/ratings";
import type { createClient } from "@/lib/supabase/server";
import type { Dinner, RestaurantCache } from "@/lib/supabase/database.types";
import { formatInZone } from "@/lib/timezone";

export type Person = { id: string; name: string; avatarUrl: string | null };
export type Guest = Person & { answer: "going" | "not_going" | null; plusOnes: number };
export type Note = { id: string; userId: string; name: string; body: string };
export type Backup = { placeId: string; name: string; about: string };

export type DinnerPage = {
  id: string;
  title: string;
  userId: string;
  isHost: boolean;
  card: { name: string; emoji: string | null; about: string | null; color: string | null };
  paths: { back: string; edit: string | null; plan: string };
  shareUrl: string | null;
  stage: DinnerStage;
  /** "Friday, Jan 8" */
  day: string | null;
  /** "YYYY-MM-DD" and "19:30", as the inputs want them */
  night: string | null;
  clock: string | null;
  /** "7:30 PM" */
  time: string | null;
  place: RestaurantCache | null;
  /** You first, then whoever's coming */
  guests: Guest[];
  coming: number;
  /** How many guests each person may bring */
  guestsEach: number;
  notes: Note[];
  event: CalendarEvent | null;
  ratings: { count: number; mine: RatingAnswers | null; canRate: boolean; results: RatingResults | null };
  /** A one-off its host can still close to new people */
  canCloseList: boolean;
  /** Only for club dinners without a table yet */
  table: { others: string | null; backups: Backup[] } | null;
  booking: { seats: number | null; by: string | null; platform: Dinner["reservation_platform"]; confirmation: string | null; canChange: boolean; problem: string | null } | null;
};

type Props = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  dinner: Dinner;
  userId: string;
  isHost: boolean;
  /** At the top of the screen */
  title: string;
  /** Everyone in the club, or everyone who answered a one-off */
  people: Person[];
  card: DinnerPage["card"];
  paths: DinnerPage["paths"] & { dinner: string };
  shareUrl: string | null;
};

export const dinnerDates = (dinner: Dinner): DinnerDates => ({
  clubId: dinner.club_id, status: dinner.status, targetDate: dinner.target_date, reservationAt: dinner.reservation_datetime, timezone: dinner.timezone,
});

const MOST_GUESTS = 10;
const ORDER = { going: 0, none: 1, not_going: 2 };

export async function loadDinnerPage({ supabase, dinner, userId, isHost, title, people, card, paths, shareUrl }: Props): Promise<DinnerPage> {
  const now = new Date();
  const isClub = !!dinner.club_id;
  const needsTable = isClub && dinner.status !== "confirmed" && dinner.status !== "completed" && dinner.status !== "cancelled";

  const [{ data: place }, { data: rsvps }, { data: rawNotes }, { data: attempts }, { data: options }, { data: votes }, { data: ratings }] = await Promise.all([
    dinner.winning_restaurant_place_id
      ? supabase.from("restaurant_cache").select("*").eq("place_id", dinner.winning_restaurant_place_id).maybeSingle()
      : { data: null },
    supabase.from("rsvps").select("user_id, status, plus_ones").eq("dinner_id", dinner.id),
    supabase.from("dinner_comments").select("id, user_id, body, users ( name, email )").eq("dinner_id", dinner.id).order("created_at"),
    needsTable ? supabase.from("reservation_attempts").select("user_id, status").eq("dinner_id", dinner.id).neq("status", "abandoned").order("created_at") : { data: [] },
    needsTable ? supabase.from("poll_options").select("id, place_id").eq("dinner_id", dinner.id).is("removed_at", null).order("created_at") : { data: [] },
    needsTable ? supabase.from("votes").select("option_id, user_id").eq("dinner_id", dinner.id) : { data: [] },
    dinner.status === "completed" ? supabase.from("dinner_ratings").select("*").eq("dinner_id", dinner.id).order("created_at") : { data: [] },
  ]);

  const nameOf = (id: string) => people.find((person) => person.id === id)?.name ?? "Someone";
  const guests = people
    .map((person): Guest => {
      const rsvp = rsvps?.find((r) => r.user_id === person.id);
      // One-offs used to offer Maybe. It counts as not answered yet
      const answer = rsvp?.status === "going" || rsvp?.status === "not_going" ? rsvp.status : null;
      return { ...person, answer, plusOnes: answer === "going" ? rsvp?.plus_ones ?? 0 : 0 };
    })
    .sort((a, b) => Number(b.id === userId) - Number(a.id === userId) || ORDER[a.answer ?? "none"] - ORDER[b.answer ?? "none"]);
  const coming = guests.reduce((sum, guest) => sum + (guest.answer === "going" ? 1 + guest.plusOnes : 0), 0);

  const dates = dinnerDates(dinner);
  const mine = ratings?.find((rating) => rating.user_id === userId);
  const results = ratingResults(ratings ?? []);
  const stage = dinnerStage({
    dinner: { ...dates, ratingsOpenUntil: dinner.ratings_open_until, hasPlace: !!place },
    userId, isHost, now, rated: !!mine, average: results.average,
    attempts: (attempts ?? []).map((a) => ({ userId: a.user_id, status: a.status })),
    answer: guests.find((guest) => guest.id === userId)?.answer ?? null,
  });

  const { night, time: clock } = currentNight(dates);
  const at = dinnerTime(dates);
  const booked = isClub && dinner.status === "confirmed";
  const canChange = booked && (isHost || dinner.reserved_by === userId);

  return {
    id: dinner.id,
    title, userId, isHost, card, shareUrl,
    canCloseList: !isClub && isHost && dinner.status === "polling",
    paths: { back: paths.back, edit: paths.edit, plan: paths.plan },
    stage,
    day: night && formatNight(night),
    night, clock,
    time: at && formatInZone(at, dinner.timezone, { hour: "numeric", minute: "2-digit" }),
    place,
    guests, coming,
    guestsEach: dinner.plus_ones_enabled ? dinner.plus_ones_max ?? MOST_GUESTS : 0,
    notes: (rawNotes ?? []).map((note) => ({ id: note.id, userId: note.user_id, name: note.user_id === userId ? "You" : memberName(note.users), body: note.body })),
    event: at
      ? dinnerEvent({ dinnerId: dinner.id, who: card.name, place, at, confirmation: dinner.confirmation_number, url: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app"}${paths.dinner}` })
      : null,
    ratings: {
      count: ratings?.length ?? 0,
      mine: mine
        ? { overall: mine.overall_score ?? mine.stars, food: mine.food_score, vibe: mine.vibe_score, value: mine.value_score, wouldReturn: mine.would_return, tags: mine.tags ?? [], note: mine.note ?? "" }
        : null,
      canRate: stage.moment === "rate" || stage.moment === "missed" || stage.moment === "rated",
      // What others said would sway anyone who hasn't rated yet, so it isn't even sent to them
      results: stage.moment === "rated" || stage.moment === "closed" ? results : null,
    },
    table: needsTable
      ? { others: bookingStatus((attempts ?? []).map((a) => ({ userId: a.user_id, status: a.status, name: nameOf(a.user_id) })), userId), backups: await loadBackups() }
      : null,
    booking: booked
      ? {
        seats: dinner.party_size, by: dinner.reserved_by && (dinner.reserved_by === userId ? "You" : nameOf(dinner.reserved_by)),
        platform: dinner.reservation_platform, confirmation: dinner.confirmation_number, canChange,
        problem: canChange ? seatsProblem(dinner.party_size, coming) : null,
      }
      : null,
  };

  /** The other places people suggested, most votes first */
  async function loadBackups(): Promise<Backup[]> {
    const others = (options ?? []).filter((option) => option.place_id !== dinner.winning_restaurant_place_id);
    if (others.length === 0) return [];
    const { data: places } = await supabase.from("restaurant_cache").select("place_id, name, address").in("place_id", others.map((o) => o.place_id));
    const votesFor = (id: string) => (votes ?? []).filter((vote) => vote.option_id === id && people.some((person) => person.id === vote.user_id)).length;
    return others
      .map((option) => ({ option, votes: votesFor(option.id), place: places?.find((p) => p.place_id === option.place_id) }))
      .sort((a, b) => b.votes - a.votes)
      .flatMap(({ option, votes: count, place: other }) => other
        ? [{ placeId: option.place_id, name: other.name, about: [`${count} ${count === 1 ? "vote" : "votes"}`, shortAddress(other.address)].filter(Boolean).join(", ") }]
        : []);
  }
}

/** What a link in an email asked to open. Nothing is saved until something is tapped */
export type Arriving = { calendar: boolean; cant: boolean; stars: number | null };

export function arrivingFrom({ calendar, answer, stars }: { calendar?: unknown; answer?: unknown; stars?: unknown }): Arriving {
  return { calendar: calendar === "1", cant: answer === "no", stars: typeof stars === "string" && /^[1-5]$/.test(stars) ? Number(stars) : null };
}

/** What the edit screen shows about a dinner, for club dinners and one-offs */
export async function loadEditDinner(dinner: Dinner, { userId, people, rsvps, place }: {
  userId: string; people: { id: string; name: string }[]; rsvps: { user_id: string }[]; place: Place | null;
}) {
  const now = new Date();
  const dates = dinnerDates(dinner);
  const { night, time } = currentNight(dates);
  const days = daysUntilDinner(dates, now);
  const answered = new Set(rsvps.map((rsvp) => rsvp.user_id));
  return {
    dinnerId: dinner.id,
    isClub: !!dinner.club_id,
    title: dinner.title ?? "Dinner",
    emoji: dinner.emoji,
    night, time, place,
    today: todayIn(dinner.timezone, now),
    booked: !!dinner.club_id && dinner.status === "confirmed",
    canFinish: !!place && days !== null && days <= 0,
    emails: await countChangeEmails(dinner.id, userId),
    guests: { on: dinner.plus_ones_enabled, most: dinner.plus_ones_max ?? MOST_GUESTS },
    answered: people.filter(({ id }) => id !== userId && answered.has(id)).map(({ id, name }) => ({ id, name })),
  };
}
