// Rules for the link people share for a club dinner: /join/<invite token>/<dinner id>.
// No imports, so the tests can load this file directly.

const DAY_MS = 24 * 60 * 60 * 1000;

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
  dinner: { club_id: string | null; status: string; target_date: string | null } | null;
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
  if (!dinner.target_date) return "nights_open";
  // target_date is noon UTC on the night, so a day later the evening is over
  const isOver = now.getTime() - new Date(dinner.target_date).getTime() > DAY_MS;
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

/** Opening this page joins the club, so only ever link to it with a plain <a>. */
export function joinCompletePath(token: string, dinnerId: string): string {
  return `/join/${encodeURIComponent(token)}/complete?dinner=${encodeURIComponent(dinnerId)}`;
}

/** Links get opened days after they're sent, so don't share one that's about to expire. */
export function inviteNeedsRenewal(expiresAt: string, now: Date): boolean {
  return new Date(expiresAt).getTime() - now.getTime() < 7 * DAY_MS;
}
