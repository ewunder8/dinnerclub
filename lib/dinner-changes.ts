// Moving a dinner to another night, time or place: what to save, and what can't be changed.
// It only takes data, so tests/dinner-changes.test.mjs can cover it.
import { dinnerTime, type DinnerDates } from "@/lib/dinner-stage";
import { todayIn } from "@/lib/nights";
import { dateOnlyToTimestamp, isoToZonedInput, resolveTimeZone, zonedTimeToIso } from "@/lib/timezone";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export const isDay = (day: unknown): day is string =>
  typeof day === "string" && DAY.test(day) && !Number.isNaN(Date.parse(dateOnlyToTimestamp(day)))
  // "2027-02-31" would roll over into March
  && new Date(dateOnlyToTimestamp(day)).toISOString().startsWith(day);

/** The moment a table is booked for, or null if the night or time isn't one, or has gone by */
export function bookedTime(night: string, time: string, timeZone: string | null, now: Date): string | null {
  if (!isDay(night) || !TIME.test(time) || night < todayIn(timeZone, now)) return null;
  return zonedTimeToIso(`${night}T${time}`, resolveTimeZone(timeZone));
}

/** The night and time a dinner is set for now, as the inputs want them. No time for a night without a table */
export function currentNight(d: DinnerDates): { night: string | null; time: string | null } {
  const at = dinnerTime(d);
  if (!at) return { night: d.targetDate?.slice(0, 10) ?? null, time: null };
  const [night, time] = isoToZonedInput(at, resolveTimeZone(d.timezone)).split("T");
  return { night, time };
}

export type DinnerChange = { night?: string; time?: string; placeId?: string };

type Update = {
  target_date?: string;
  reservation_datetime?: string;
  winning_restaurant_place_id?: string;
  confirmation_number?: null;
  reservation_platform?: null;
};

/** What to save, or `update: null` when it's all the same as before */
export function planChange(
  dinner: DinnerDates & { stage: string; placeId: string | null }, change: DinnerChange, now: Date
): { update: Update | null } | { error: string } {
  if (dinner.status === "cancelled" || dinner.status === "completed") return { error: "This dinner is over, so it can't be changed." };
  if (dinner.clubId && dinner.stage === "date_voting") return { error: "Lock in a night first." };

  const update: Update = {};
  const current = currentNight(dinner);
  const night = change.night ?? current.night;
  // A club's night without a table is only a day. Everything else has a time
  const time = dinner.clubId && !current.time ? null : change.time ?? current.time ?? "";

  if (night !== current.night || (time || null) !== current.time) {
    if (!isDay(night)) return { error: "Pick a night." };
    if (night < todayIn(dinner.timezone, now)) return { error: "That night has gone by. Pick another." };
    if (time === null) {
      update.target_date = dateOnlyToTimestamp(night);
    } else {
      const at = bookedTime(night, time, dinner.timezone, now);
      if (!at) return { error: "Pick a time." };
      update.target_date = dinner.clubId ? dateOnlyToTimestamp(night) : at;
      if (dinner.status === "confirmed") update.reservation_datetime = at;
    }
  }

  if (change.placeId && change.placeId !== dinner.placeId) {
    if (dinner.clubId && dinner.stage !== "winner" && dinner.status !== "confirmed") return { error: "Pick the winner first." };
    update.winning_restaurant_place_id = change.placeId;
    // They belong to the table at the old place
    if (dinner.clubId && dinner.status === "confirmed") Object.assign(update, { confirmation_number: null, reservation_platform: null });
  }

  return { update: Object.keys(update).length > 0 ? update : null };
}
