// Finished dinners with who came and how it went. The club's page and Past dinners both use it.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FinishedDinner } from "@/lib/club-history";
import { rows } from "@/lib/dashboard-data";
import { dinnerTime, formatDinnerDay } from "@/lib/dinner-stage";
import { extractCuisineFromTypes } from "@/lib/place-text";
import type { Database, Dinner, DinnerRatingSummary, RestaurantCache } from "@/lib/supabase/database.types";

export const PAST_COLUMNS =
  "id, club_id, created_by, title, emoji, status, target_date, reservation_datetime, timezone, winning_restaurant_place_id, created_at";
export type PastRow = Pick<
  Dinner,
  | "id" | "club_id" | "created_by" | "title" | "emoji" | "status" | "target_date" | "reservation_datetime" | "timezone"
  | "winning_restaurant_place_id" | "created_at"
>;

export type PastDinner = FinishedDinner & {
  clubId: string | null;
  title: string | null;
  emoji: string | null;
  place: RestaurantCache | null;
  summary: DinnerRatingSummary | null;
  /** The dinner's own moment or day, for sorting */
  at: string;
  /** "Nov 20", with the year once it isn't this year's */
  day: string;
};

const datesOf = (d: PastRow) => ({ clubId: d.club_id, status: d.status, targetDate: d.target_date, reservationAt: d.reservation_datetime, timezone: d.timezone });

/** When a dinner was. Very old ones never saved a night, so all that's left is when they were made */
export function whenItWas(d: PastRow, now: Date): { at: string; day: string } {
  const at = dinnerTime(datesOf(d)) ?? d.target_date ?? d.created_at;
  const say = (options: Intl.DateTimeFormatOptions) => formatDinnerDay({ ...datesOf(d), targetDate: d.target_date ?? d.created_at }, options) ?? "";
  const sameYear = say({ year: "numeric" }) === String(now.getFullYear());
  return { at, day: say({ month: "short", day: "numeric", ...(sameYear ? {} : { year: "numeric" }) }) };
}

/** Newest first */
export async function loadPastDinners(supabase: SupabaseClient<Database>, dinners: PastRow[], now: Date): Promise<PastDinner[]> {
  if (dinners.length === 0) return [];
  const ids = dinners.map((d) => d.id);
  const placeIds = [...new Set(dinners.flatMap((d) => d.winning_restaurant_place_id ?? []))];

  const [places, summaries, rsvps, votes, options] = await Promise.all([
    placeIds.length ? supabase.from("restaurant_cache").select("*").in("place_id", placeIds).then(rows) : [],
    supabase.from("dinner_rating_summaries").select("*").in("dinner_id", ids).then(rows),
    supabase.from("rsvps").select("dinner_id, user_id").in("dinner_id", ids).eq("status", "going").then(rows),
    supabase.from("votes").select("dinner_id, user_id").in("dinner_id", ids).then(rows),
    supabase.from("poll_options").select("dinner_id, place_id, suggested_by").in("dinner_id", ids).then(rows),
  ]);

  return dinners
    .map((d): PastDinner => {
      const place = places.find((p) => p.place_id === d.winning_restaurant_place_id) ?? null;
      const summary = summaries.find((s) => s.dinner_id === d.id) ?? null;
      return {
        id: d.id, clubId: d.club_id, title: d.title, emoji: d.emoji, place, summary, ...whenItWas(d, now),
        average: summary?.avg_overall ?? null,
        cuisine: extractCuisineFromTypes(place?.types ?? null),
        pickedBy: options.find((o) => o.dinner_id === d.id && o.place_id === d.winning_restaurant_place_id)?.suggested_by ?? null,
        going: rsvps.filter((r) => r.dinner_id === d.id).map((r) => r.user_id),
        voters: votes.filter((v) => v.dinner_id === d.id).map((v) => v.user_id),
      };
    })
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}
