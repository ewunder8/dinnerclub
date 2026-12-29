// Rules for the link people share for a club dinner: /join/<invite token>/<dinner id>.
import { answersToText, type NightAnswers } from "@/lib/nights";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

type DinnerDates = {
  status: string;
  target_date: string | null;
  reservation_datetime?: string | null;
  timezone?: string | null;
};

/** When the dinner is, and the zone to show it in (null means the app's default). */
export type DinnerNight = { at: string; timeZone: string | null };

/** The booked time if there is one, since a table can end up on another night than the one picked. */
export function dinnerNight(dinner: DinnerDates): DinnerNight | null {
  if (dinner.status === "confirmed" && dinner.reservation_datetime) {
    return { at: dinner.reservation_datetime, timeZone: dinner.timezone ?? null };
  }
  // Picked nights are plain days, saved as noon UTC
  return dinner.target_date ? { at: dinner.target_date, timeZone: "UTC" } : null;
}

/** Plain days are saved as noon UTC, so a day later the evening is over everywhere in the US. */
function isDayOver(noonUtc: string, now: Date): boolean {
  return now.getTime() - new Date(noonUtc).getTime() > DAY_MS;
}

/** Offered nights ("YYYY-MM-DD") that haven't passed. */
export function upcomingNights(nights: string[], now: Date): string[] {
  return nights.filter((night) => !isDayOver(`${night}T12:00:00Z`, now));
}

export type DinnerLinkState =
  | "member"
  | "not_found"
  | "invite_ended"
  | "cancelled"
  | "past"
  | "night_locked"
  | "nights_open";

/** What to show someone who opens a dinner link. */
export function dinnerLinkState({
  invite,
  dinner,
  isMember,
  now,
}: {
  invite: { club_id: string | null; status: string; expires_at: string } | null;
  dinner: ({ club_id: string | null } & DinnerDates) | null;
  /** Of the dinner's own club */
  isMember: boolean;
  now: Date;
}): DinnerLinkState {
  // One-off dinners have their own invite links
  if (!dinner?.club_id) return "not_found";
  // Members can always open their dinner, even from an old link
  if (isMember) return "member";
  // An invite to one club must not reveal another club's dinner
  if (!invite || invite.club_id !== dinner.club_id) return "not_found";
  if (invite.status !== "active" || new Date(invite.expires_at) < now) return "invite_ended";
  if (dinner.status === "cancelled") return "cancelled";
  if (dinner.status === "completed") return "past";
  const night = dinnerNight(dinner);
  if (!night) return "nights_open";
  const isBooked = night.at === dinner.reservation_datetime;
  const isOver = isBooked
    ? now.getTime() - new Date(night.at).getTime() > 6 * HOUR_MS
    : isDayOver(night.at, now);
  return isOver ? "past" : "night_locked";
}

/** First name only, and never an email address: strangers can see this. */
export function hostFirstName(name: string | null | undefined): string | null {
  const first = name?.trim().split(/\s+/)[0];
  return first && !first.includes("@") ? first : null;
}

export function dinnerLinkPath(token: string, dinnerId: string): string {
  return `/join/${encodeURIComponent(token)}/${encodeURIComponent(dinnerId)}`;
}

/**
 * Opening this page joins the club, so only ever link to it with a plain <a>.
 * Answers given before joining go along in the address and are saved after it.
 */
export function joinCompletePath(token: string, dinnerId: string, answers: NightAnswers = {}): string {
  const text = answersToText(answers);
  return `/join/${encodeURIComponent(token)}/complete?dinner=${encodeURIComponent(dinnerId)}${text && `&answers=${text}`}`;
}

/** Links get opened days after they're sent, so don't share one that's about to expire. */
export function inviteNeedsRenewal(expiresAt: string, now: Date): boolean {
  return new Date(expiresAt).getTime() - now.getTime() < 7 * DAY_MS;
}
