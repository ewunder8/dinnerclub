// Rules for the link people share for a one-off dinner: /dinners/join/<invite token>.
// No runtime imports, so the tests can load this file directly.

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export type OneOffLinkState =
  | "not_found"
  | "dinner"
  | "cancelled"
  | "past"
  | "closed"
  | "expired"
  | "ask";

/** What to do with someone who opens a one-off dinner's link. Opening it never answers for them. */
export function oneOffLinkState({
  invite,
  dinner,
  isGuest,
  now,
}: {
  invite: { status: string; expires_at: string } | null;
  dinner: { status: string; target_date: string | null } | null;
  /** Hosting, or already answered, whether yes or no */
  isGuest: boolean;
  now: Date;
}): OneOffLinkState {
  if (!invite || !dinner) return "not_found";
  if (isGuest) return "dinner";
  if (dinner.status === "cancelled") return "cancelled";
  const isOver = !!dinner.target_date && now.getTime() - new Date(dinner.target_date).getTime() > SIX_HOURS_MS;
  if (dinner.status === "completed" || isOver) return "past";
  // A confirmed one-off is one whose host closed the guest list
  if (dinner.status === "confirmed") return "closed";
  if (invite.status !== "active" || new Date(invite.expires_at) < now) return "expired";
  return "ask";
}
