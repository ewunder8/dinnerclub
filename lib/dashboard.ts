// The dashboard's rules: which dinner goes on the big card, what's waiting on
// you, and what each dinner and club says about itself. It only takes data and
// returns words, so tests/dashboard.test.mjs can cover it.
// The data comes from lib/dashboard-data.ts.
import { daysUntilDinner, dinnerTime, formatDinnerDay } from "@/lib/dinner-stage";
import { formatNight as nightWords, listWith } from "@/lib/nights";
import {
  DEFAULT_TIME_ZONE, calendarDaysUntil, dateOnlyToTimestamp, daysUntilTargetDay,
  formatInZone, resolveTimeZone,
} from "@/lib/timezone";

/** Hosts are asked to finish up a dinner for this many days after it */
const FINISH_UP_DAYS = 14;
/** A dinner that never got a table leaves the dashboard this many days after its night */
const NEVER_BOOKED_DAYS = 3;

export type DashboardClub = {
  id: string; name: string; emoji: string | null; color: string;
  /** When its last finished dinner was */
  lastDinner: string | null;
};

export type DashboardDinner = {
  id: string;
  /** null for a one-off dinner */
  clubId: string | null;
  title: string | null;
  emoji: string | null;
  status: string;
  stage: string;
  /** Club dinners: a plain day. One-offs: the exact moment */
  targetDate: string | null;
  reservationAt: string | null;
  timezone: string | null;
  /** The place that was picked */
  placeName: string | null;
  hostName: string | null;
  /** Hosting or cohosting */
  isHost: boolean;
  myAnswer: string | null;
  /** First names of everyone else who said yes */
  going: string[];
  /** Offered nights, "YYYY-MM-DD", in order */
  nights: string[];
  nightsOpen: boolean;
  answeredNights: boolean;
  stillToAnswer: number;
  placeCount: number;
  voteOpen: boolean;
  voted: boolean;
  stillToVote: number;
  peopleBooking: number;
  ratingsOpenUntil: string | null;
  rated: boolean;
};

export type DashboardSeat = {
  id: string; clubId: string; restaurantName: string; at: string; timezone: string | null;
};

export type DashboardInvite = {
  id: string; clubName: string; clubEmoji: string | null; clubColor: string | null; invitedBy: string;
};

type Look = { name: string; emoji: string | null; color: string };

export type DashboardCard =
  | (Look & {
      kind: "next";
      opener: string; sub: string; when: string; where: string;
      href: string;
      /** null for a seat, which has nothing to answer */
      dinnerId: string | null;
      asks: boolean;
      myAnswer: "going" | "not_going" | null;
      going: string[];
    })
  | (Look & { kind: "picking"; opener: string; sub: string; when: string; where: null; href: string })
  | (Look & { kind: "plan"; opener: string; sub: string; clubId: string })
  | { kind: "welcome" };

export type DashboardTask = Look & {
  key: string; title: string; sub: string; action: string;
  /** null for an invite, which is accepted on the page */
  href: string | null;
  inviteId: string | null;
};

export type DashboardUpcoming = { key: string; title: string; line: string; emoji: string | null; color: string; href: string };
export type DashboardClubCard = Look & { id: string; line: string };

export type Dashboard = {
  card: DashboardCard | null;
  tasks: DashboardTask[];
  upcoming: DashboardUpcoming[];
  clubs: DashboardClubCard[];
};

const isUnfinished = (d: DashboardDinner) => d.status !== "cancelled" && d.status !== "completed";
const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

type Row = { title: string; sub: string; action: string };

/** The words for a dinner. The dashboard and the club's page both use them, so the two never disagree */
function dinnerWords(now: Date, clubs: Pick<DashboardClub, "id" | "name" | "emoji" | "color">[]) {
  const clubOf = (id: string | null) => clubs.find((c) => c.id === id);
  const isBooked = (d: DashboardDinner) => d.status === "confirmed" && !!d.reservationAt;
  const nightOf = (d: DashboardDinner) => dinnerTime(d) ?? d.targetDate;
  const daysUntil = (d: DashboardDinner) => daysUntilDinner(d, now);
  const formatNight = (d: DashboardDinner, options: Intl.DateTimeFormatOptions) => formatDinnerDay(d, options) ?? "";
  const timeOf = (iso: string, zone: string | null) => formatInZone(iso, zone, { hour: "numeric", minute: "2-digit" });
  const shortNight = (d: DashboardDinner) => formatNight(d, { weekday: "short", month: "short", day: "numeric" });
  const longNight = { weekday: "long", month: "short", day: "numeric" } as const;
  /** Nights still being offered that haven't gone by */
  const nightsLeft = (d: DashboardDinner) => d.nights.filter((n) => daysUntilTargetDay(dateOnlyToTimestamp(n), d.timezone, now) >= 0);
  const isPicking = (d: DashboardDinner) => !nightOf(d) && d.stage === "date_voting";

  // ── What a dinner looks like ──
  const look = (d: DashboardDinner): Look => {
    const club = clubOf(d.clubId);
    return club
      ? { name: club.name, emoji: club.emoji, color: club.color }
      : { name: d.title || "Dinner", emoji: d.emoji, color: "gold" };
  };
  const hrefOf = (d: DashboardDinner) => (d.clubId ? `/clubs/${d.clubId}/dinners/${d.id}` : `/dinners/${d.id}`);
  const answerOf = (d: DashboardDinner) => (d.myAnswer === "going" || d.myAnswer === "not_going" ? d.myAnswer : null);
  const hostLine = (d: DashboardDinner) => (d.isHost ? "You're hosting" : d.hostName ? `Hosted by ${d.hostName}` : "");


  /** Where it is, once there's a night */
  const whereLine = (d: DashboardDinner): string => {
    const moment = dinnerTime(d);
    if (d.placeName) return moment ? `${d.placeName}, ${timeOf(moment, d.timezone)}` : `${d.placeName}. No table booked yet.`;
    return d.clubId ? "Place: still voting" : `${timeOf(moment!, d.timezone)}. No place picked yet.`;
  };

  const whenOf = (d: DashboardDinner) => nightOf(d) ?? nightsLeft(d)[0] ?? "9999";

  /** Still worth a line: not gone by, or gone by only just without ever getting a table */
  function isShown(d: DashboardDinner): boolean {
    const days = daysUntil(d);
    if (days !== null) return days >= 0 || (!!d.clubId && !isBooked(d) && days >= -NEVER_BOOKED_DAYS);
    const lastNight = d.nights.at(-1);
    return !lastNight || daysUntilTargetDay(dateOnlyToTimestamp(lastNight), d.timezone, now) >= -NEVER_BOOKED_DAYS;
  }

  /** What this dinner needs from you, if anything */
  const taskFor = (d: DashboardDinner, onCard: string | null): Row | null => {
    const { name } = look(d);
    const days = daysUntil(d);

    if (d.status === "completed") {
      if (!d.ratingsOpenUntil || new Date(d.ratingsOpenUntil) <= now || d.rated || answerOf(d) === "not_going") return null;
      const left = calendarDaysUntil(d.ratingsOpenUntil, resolveTimeZone(d.timezone), now);
      const until = left === 0 ? "tonight" : left === 1 ? "tomorrow" : formatInZone(d.ratingsOpenUntil, d.timezone, { weekday: "long" });
      return { title: `Rate ${d.placeName ?? "your dinner"}`, sub: `${name}, until ${until}`, action: "Rate" };
    }
    if (d.status === "cancelled") return null;

    if (days !== null && days < 0) {
      const canFinish = d.isHost && (isBooked(d) || !d.clubId) && days >= -FINISH_UP_DAYS;
      if (!canFinish) return null;
      const which = days > -7 ? `${formatNight(d, { weekday: "long" })}'s` : `the ${formatNight(d, { month: "short", day: "numeric" })}`;
      return { title: `Finish up ${which} dinner`, sub: `${name}. Then everyone can rate it.`, action: "Finish" };
    }

    if (isPicking(d)) {
      const left = nightsLeft(d).length;
      if (!d.nightsOpen || left === 0) return null;
      if (!d.answeredNights) return { title: "Pick your nights", sub: `${name}, ${left} ${left === 1 ? "choice" : "choices"}`, action: "Answer" };
      if (d.isHost && d.stillToAnswer === 0) return { title: "Lock in the night", sub: `${name}. Everyone has answered.`, action: "Lock" };
      return null;
    }

    const sub = days === null ? name : `${name}, ${shortNight(d)}`;
    if (d.placeName) {
      if (answerOf(d) === null) return d.id === onCard ? null : { title: "Are you coming?", sub, action: "Answer" };
      const needsBooking = !!d.clubId && d.isHost && !isBooked(d) && d.status !== "waitlisted" && d.peopleBooking === 0;
      return needsBooking ? { title: "Book the table", sub: `${d.placeName}, ${shortNight(d)}`, action: "Book" } : null;
    }
    if (!d.clubId || d.placeCount === 0) return null;
    if (d.voteOpen && !d.voted) return { title: "Vote on a place", sub, action: "Vote" };
    if (d.isHost && (!d.voteOpen || d.stillToVote === 0)) {
      return { title: "Pick the winner", sub: `${name}. ${d.voteOpen ? "Everyone has voted." : "Voting has closed."}`, action: "Pick" };
    }
    return null;
  };

  /** Where it stands, in a line */
  const standing = (d: DashboardDinner): string => {
    if (isPicking(d)) {
      return `Picking a night. ${d.stillToAnswer === 0 ? "Everyone has answered" : `${people(d.stillToAnswer)} still to answer`}.`;
    }
    const moment = dinnerTime(d);
    const night = nightOf(d) ? `${shortNight(d)}${moment ? `, ${timeOf(moment, d.timezone)}` : ""}. ` : "";
    if (answerOf(d) === "not_going") return `${nightOf(d) ? `${shortNight(d)}. ` : ""}You can't make it.`;
    if (!d.clubId) return `${night}${d.status === "confirmed" ? "The guest list is set." : "RSVPs are open."}`;
    if (isBooked(d)) return `${night}Table booked.`;
    if (!d.placeName) return `${night}Voting on a place.`;
    if (d.status === "waitlisted") return `${night}On a waitlist.`;
    return `${night}${d.peopleBooking > 0 ? `${people(d.peopleBooking)} trying to book.` : "No table booked yet."}`;
  };

  return { answerOf, clubOf, daysUntil, formatNight, hostLine, hrefOf, isPicking, isShown, longNight, look, nightOf, nightsLeft, shortNight, standing, taskFor, timeOf, whenOf, whereLine };
}

export function buildDashboard({ now, clubs, dinners, seats, invites }: {
  now: Date;
  clubs: DashboardClub[];
  dinners: DashboardDinner[];
  seats: DashboardSeat[];
  invites: DashboardInvite[];
}): Dashboard {
  const {
    answerOf, clubOf, daysUntil, formatNight, hostLine, hrefOf, isPicking, isShown, longNight, look, nightOf, nightsLeft,
    shortNight, standing, taskFor, timeOf, whenOf, whereLine,
  } = dinnerWords(now, clubs);
  const active = dinners.filter(isUnfinished);

  // ── The big card ──
  const inDays = (days: number) => (days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`);
  const nextDinners = [
    ...active
      .filter((d) => answerOf(d) !== "not_going" && (daysUntil(d) ?? -1) >= 0)
      .map((d) => ({ id: d.id, at: nightOf(d)!, days: daysUntil(d)!, dinner: d, seat: null })),
    ...seats
      .map((s) => ({ id: s.id, at: s.at, days: calendarDaysUntil(s.at, resolveTimeZone(s.timezone), now), dinner: null, seat: s }))
      .filter((s) => s.days >= 0),
  ].sort((a, b) => a.days - b.days || a.at.localeCompare(b.at));

  const lastDinnerTime = (c: DashboardClub) => (c.lastDinner ? new Date(c.lastDinner).getTime() : 0);

  const pickCard = (): { card: DashboardCard | null; id: string | null } => {
    const next = nextDinners[0];
    if (next?.seat) {
      const s = next.seat;
      const club = clubOf(s.clubId);
      return {
        id: s.id,
        card: {
          kind: "next", name: club?.name ?? "A club dinner", emoji: club?.emoji ?? null, color: club?.color ?? "gold",
          opener: `Your next dinner is ${inDays(next.days)}`, sub: "You have a seat",
          when: formatInZone(s.at, s.timezone, longNight), where: `${s.restaurantName}, ${timeOf(s.at, s.timezone)}`,
          href: `/clubs/${s.clubId}`, dinnerId: null, asks: false, myAnswer: null, going: [],
        },
      };
    }
    if (next?.dinner) {
      const d = next.dinner;
      return {
        id: d.id,
        card: {
          kind: "next", ...look(d), opener: `Your next dinner is ${inDays(next.days)}`, sub: hostLine(d),
          when: formatNight(d, longNight),
          where: whereLine(d),
          href: hrefOf(d), dinnerId: d.id,
          asks: !!d.placeName && answerOf(d) === null, myAnswer: answerOf(d), going: d.going,
        },
      };
    }

    const picking = active.filter((d) => isPicking(d) && nightsLeft(d).length > 0)
      .sort((a, b) => nightsLeft(a)[0].localeCompare(nightsLeft(b)[0]))[0];
    if (picking) {
      return {
        id: picking.id,
        card: {
          kind: "picking", ...look(picking), opener: "Your next dinner", sub: hostLine(picking),
          when: listWith("or", nightsLeft(picking).sort().map((night) => nightWords(night, "short"))), where: null, href: hrefOf(picking),
        },
      };
    }

    if (clubs.length === 0) return { id: null, card: { kind: "welcome" } };
    const waiting = clubs.filter((c) => !active.some((d) => d.clubId === c.id && isShown(d)))
      .sort((a, b) => lastDinnerTime(a) - lastDinnerTime(b))[0];
    if (!waiting) return { id: null, card: null };
    return {
      id: null,
      card: {
        kind: "plan", name: waiting.name, emoji: waiting.emoji, color: waiting.color, clubId: waiting.id,
        opener: "Nothing planned yet",
        sub: waiting.lastDinner ? `Last dinner ${timeAgo(waiting.lastDinner, now)}` : "No dinners yet",
      },
    };
  };

  const { card, id: onCard } = pickCard();

  // ── Waiting on you ──
  /** Upcoming dinners first, then ones to finish up, then ratings */
  const urgency = (d: DashboardDinner) => (d.status === "completed" ? 2 : (daysUntil(d) ?? 0) < 0 ? 1 : 0);
  const bySoonest = (a: DashboardDinner, b: DashboardDinner) => urgency(a) - urgency(b) || whenOf(a).localeCompare(whenOf(b));

  const dinnerTasks = [...dinners].sort(bySoonest).flatMap((d) => {
    const row = taskFor(d, onCard);
    return row ? [{ key: d.id, ...look(d), ...row, href: hrefOf(d), inviteId: null }] : [];
  });
  const tasks: DashboardTask[] = [
    ...invites.map((i) => ({
      key: i.id, name: i.clubName, emoji: i.clubEmoji, color: i.clubColor ?? "gold",
      title: `Join ${i.clubName}`, sub: `${i.invitedBy} invited you`, action: "Join", href: null, inviteId: i.id,
    })),
    ...dinnerTasks,
  ];

  // ── Also coming up ──
  const inTasks = new Set(tasks.map((t) => t.key));
  const upcoming: DashboardUpcoming[] = [
    ...active.filter((d) => d.id !== onCard && !inTasks.has(d.id) && isShown(d)).map((d) => {
      const { name, emoji, color } = look(d);
      return { at: whenOf(d), row: { key: d.id, title: name, line: standing(d), emoji, color, href: hrefOf(d) } };
    }),
    ...seats.filter((s) => s.id !== onCard && calendarDaysUntil(s.at, resolveTimeZone(s.timezone), now) >= 0).map((s) => ({
      at: s.at,
      row: {
        key: s.id, title: s.restaurantName, emoji: clubOf(s.clubId)?.emoji ?? null, color: clubOf(s.clubId)?.color ?? "gold",
        line: `${formatInZone(s.at, s.timezone, { weekday: "short", month: "short", day: "numeric" })}, ${timeOf(s.at, s.timezone)}. You have a seat.`,
        href: `/clubs/${s.clubId}`,
      },
    })),
  ].sort((a, b) => a.at.localeCompare(b.at)).map((u) => u.row);

  // ── Your clubs ──
  const clubCards = clubs.map(({ id, name, emoji, color, lastDinner }) => {
    const theirs = active.filter((d) => d.clubId === id && isShown(d)).sort(bySoonest);
    const planned = theirs.find((d) => (daysUntil(d) ?? -1) >= 0);
    const line = planned ? shortNight(planned)
      : theirs.some(isPicking) ? "Picking a night"
      : lastDinner ? `Last dinner ${timeAgo(lastDinner, now)}`
      : "Nothing planned";
    return { id, name, emoji, color, line };
  });

  return { card, tasks, upcoming, clubs: clubCards };
}

export type ClubCardDinner = {
  id: string; when: string; where: string; href: string;
  myAnswer: "going" | "not_going" | null; going: string[];
  /** There's a place, and you haven't said if you're coming */
  asks: boolean;
};
export type ClubWork = { id: string; title: string; line: string; action: string | null; href: string };

/** One club's unfinished dinners, for its own page: the next one for its card, and the rest in the works. */
export function clubDinners({ now, club, dinners }: {
  now: Date; club: Pick<DashboardClub, "id" | "name" | "emoji" | "color">; dinners: DashboardDinner[];
}): { card: ClubCardDinner | null; works: ClubWork[] } {
  const words = dinnerWords(now, [club]);
  const active = dinners.filter((d) => d.clubId === club.id && isUnfinished(d))
    .sort((a, b) => words.whenOf(a).localeCompare(words.whenOf(b)));
  const next = active.find((d) => (words.daysUntil(d) ?? -1) >= 0);

  const work = (d: DashboardDinner): Pick<ClubWork, "line" | "action"> => {
    if ((words.daysUntil(d) ?? 0) < 0) {
      return { line: `${words.formatNight(d, words.longNight)} has passed.`, action: d.isHost && d.placeName ? "Finish up" : null };
    }
    if (words.isPicking(d) && d.nights.length > 0 && words.nightsLeft(d).length === 0) {
      return { line: "The nights you were picking from have passed.", action: null };
    }
    return { line: words.standing(d), action: words.taskFor(d, null)?.action ?? null };
  };

  return {
    card: next
      ? {
        id: next.id, when: words.formatNight(next, words.longNight), where: words.whereLine(next), href: words.hrefOf(next),
        myAnswer: words.answerOf(next), going: next.going, asks: !!next.placeName && words.answerOf(next) === null,
      }
      : null,
    works: active.filter((d) => d !== next).map((d) => ({ id: d.id, title: d.title || "Dinner", ...work(d), href: words.hrefOf(d) })),
  };
}

/** "yesterday", "9 days ago", "6 weeks ago", "5 months ago" */
export function timeAgo(iso: string, now: Date): string {
  const days = -calendarDaysUntil(iso, DEFAULT_TIME_ZONE, now);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30.4)} months ago`;
  return "over a year ago";
}

/** One person's answers: every night still on offer, or "none of these work". */
export function hasAnsweredNights(answers: { date_id: string | null; none_of_the_above: boolean }[], nightIds: string[]): boolean {
  if (answers.some((a) => a.none_of_the_above)) return true;
  return answers.length > 0 && nightIds.every((id) => answers.some((a) => a.date_id === id));
}

/** Who has voted for a place that's still on the list. */
export function countedVoters(votes: { user_id: string; option_id: string }[], options: { id: string }[]): Set<string> {
  const listed = new Set(options.map((o) => o.id));
  return new Set(votes.filter((v) => listed.has(v.option_id)).map((v) => v.user_id));
}
