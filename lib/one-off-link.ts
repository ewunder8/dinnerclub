// Rules for the link people share for a one-off dinner: /dinners/join/<invite token>.
import { formatInZone } from "@/lib/timezone";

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
  invite: { status: string } | null;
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
  // Not its end date: the host has no way to renew it, and the dinner itself ends it
  if (invite.status !== "active") return "expired";
  return "ask";
}

export type OneOffAnswer = "going" | "not_going";

/**
 * Where a guest goes after signing in. Opening it saves their answer, so only ever
 * link to it with a plain <a>, and only after they've tapped Yes or No.
 */
export function oneOffCompletePath(token: string, answer: OneOffAnswer): string {
  return `/dinners/join/${encodeURIComponent(token)}/complete?answer=${answer === "going" ? "yes" : "no"}`;
}

export function answerFromText(text: unknown): OneOffAnswer | null {
  return text === "yes" ? "going" : text === "no" ? "not_going" : null;
}

/** Everything a stranger with the link may see. Don't add to it lightly. */
export type OneOffPreview = {
  title: string;
  emoji: string;
  hostName: string | null;
  at: string | null;
  timeZone: string | null;
  place: { place_id: string; name: string; address: string | null; beli_url: string | null } | null;
};

/** What a one-off's link says, on its page and in the group chat */
export function oneOffLinkCard(state: OneOffLinkState, { title, hostName, at, timeZone, place }: Pick<OneOffPreview, "title" | "hostName" | "at" | "timeZone"> & { place: { name: string } | null }) {
  const hosted = hostName && `Hosted by ${hostName}`;
  if (state !== "ask" && state !== "dinner") return { title, description: "Plan a dinner with your friends.", hosted, when: null, where: null };
  const when = at && formatInZone(at, timeZone, { weekday: "long", month: "short", day: "numeric" });
  const time = at && formatInZone(at, timeZone, { hour: "numeric", minute: "2-digit" });
  const details = [when, time].filter(Boolean).join(", ") + (place ? ` at ${place.name}` : "");
  return {
    title,
    description: `${details ? `${details}. ` : ""}Are you coming?`,
    hosted,
    when,
    where: [place?.name, time].filter(Boolean).join(", ") || null,
  };
}
