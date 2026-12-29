// Rules for spare seats: who sees an offer, what's left of it, and what may be offered.
// It only takes data and returns words, so tests/seats.test.mjs can cover it.
import { formatInZone } from "@/lib/timezone";

export const MAX_SPARE_SEATS = 20;
export const SEAT_NOTE_LENGTH = 200;
export const SEAT_NAME_LENGTH = 100;

type RequestStatus = "pending" | "confirmed" | "declined";

export type Seat = {
  id: string;
  createdBy: string;
  restaurantName: string;
  /** The exact moment */
  at: string;
  timezone: string | null;
  seats: number;
  note: string | null;
  status: "open" | "closed";
  requests: { id: string; userId: string; status: RequestStatus }[];
};

export type SeatOffer = {
  id: string;
  place: string;
  /** "Sat, Jan 16 at 7:00 PM" */
  when: string;
  /** "2 seats from Maya" */
  from: string;
  note: string | null;
  /** Someone can still get a seat */
  open: boolean;
  mine: boolean;
  /** What came of your own request */
  asked: "waiting" | "yes" | "no" | null;
  requestId: string | null;
  /** Only for whoever is offering */
  waiting: { id: string; name: string }[];
  given: string[];
};

/** Requests don't use up a seat until they're given one */
export function seatsLeft(seats: number, statuses: string[]): number {
  return Math.max(0, seats - statuses.filter((status) => status === "confirmed").length);
}

const ASKED = { pending: "waiting", confirmed: "yes", declined: "no" } as const;

/** The offers one person should see, soonest first */
export function seatOffers({ seats, userId, nameOf, now }: {
  seats: Seat[]; userId: string; nameOf: (id: string) => string; now: Date;
}): SeatOffer[] {
  return seats
    .filter((seat) => new Date(seat.at) > now)
    .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime())
    .flatMap((seat): SeatOffer[] => {
      const left = seatsLeft(seat.seats, seat.requests.map((r) => r.status));
      const open = seat.status === "open" && left > 0;
      const mine = seat.createdBy === userId;
      const request = seat.requests.find((r) => r.userId === userId);
      const given = mine ? seat.requests.filter((r) => r.status === "confirmed").map((r) => nameOf(r.userId)) : [];
      // Once it's closed, it only matters to whoever gave or got a seat
      if (!open && given.length === 0 && request?.status !== "confirmed") return [];

      const from = mine ? "you" : nameOf(seat.createdBy);
      return [{
        id: seat.id, place: seat.restaurantName, note: seat.note, open, mine, given,
        when: `${formatInZone(seat.at, seat.timezone, { weekday: "short", month: "short", day: "numeric" })} at ${formatInZone(seat.at, seat.timezone, { hour: "numeric", minute: "2-digit" })}`,
        from: open ? `${left} ${left === 1 ? "seat" : "seats"} from ${from}` : `From ${from}`,
        asked: request ? ASKED[request.status] : null,
        requestId: request?.id ?? null,
        waiting: mine && open ? seat.requests.filter((r) => r.status === "pending").map((r) => ({ id: r.id, name: nameOf(r.userId) })) : [],
      }];
    });
}

/** What's wrong with an offer, or null if it's fine */
export function offerProblem({ restaurantName, at, seats }: { restaurantName: string; at: string; seats: number }, now: Date): string | null {
  if (typeof restaurantName !== "string" || !restaurantName.trim()) return "Say which place it is.";
  const time = Date.parse(at);
  if (Number.isNaN(time)) return "Add the night and time.";
  if (time <= now.getTime()) return "That time has gone by. Pick another.";
  if (!Number.isInteger(seats) || seats < 1 || seats > MAX_SPARE_SEATS) return `Offer 1 to ${MAX_SPARE_SEATS} seats.`;
  return null;
}
