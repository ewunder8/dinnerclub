// Where a dinner stands for one person once its place is picked: what the screen
// says at the top, and its one main button. Club dinners and one-offs both use it.
// It only takes data and returns words, so tests/dinner-stage.test.mjs can cover it.
import { listWith } from "@/lib/nights";
import { scoreText } from "@/lib/ratings";
import { calendarDaysUntil, daysUntilTargetDay, formatInZone, formatTargetDay, isoToZonedInput, resolveTimeZone } from "@/lib/timezone";

/** A dinner's dates, the same for the dashboard and the dinner's own page */
export type DinnerDates = {
  /** null for a one-off dinner */
  clubId: string | null;
  status: string;
  /** Club dinners: a plain day. One-offs: the exact moment */
  targetDate: string | null;
  reservationAt: string | null;
  timezone: string | null;
};

/** The dinner's exact time, when it has one. A club night without a table is only a day */
export function dinnerTime(d: DinnerDates): string | null {
  if (d.reservationAt && (d.status === "confirmed" || d.status === "completed")) return d.reservationAt;
  return d.clubId ? null : d.targetDate;
}

/** Days until the dinner in its own time zone: 0 on the day, negative once that day is over */
export function daysUntilDinner(d: DinnerDates, now: Date): number | null {
  const time = dinnerTime(d);
  if (time) return calendarDaysUntil(time, resolveTimeZone(d.timezone), now);
  return d.targetDate ? daysUntilTargetDay(d.targetDate, d.timezone, now) : null;
}

export function formatDinnerDay(d: DinnerDates, options: Intl.DateTimeFormatOptions): string | null {
  const time = dinnerTime(d);
  if (time) return formatInZone(time, d.timezone, options);
  return d.targetDate && formatTargetDay(d.targetDate, options);
}

export type Attempt = { userId: string; status: string };

export type DinnerStage = {
  moment: "open" | "trying" | "waiting" | "booked" | "today" | "passed" | "rate" | "missed" | "rated" | "closed" | "cancelled";
  heading: string;
  button: "book" | "got-table" | "calendar" | "directions" | "finish" | "rate" | "plan" | null;
};

/** "Friday" for the past week, then the date */
function dayPassed(d: DinnerDates, now: Date): string {
  const days = daysUntilDinner(d, now) ?? 0;
  return formatDinnerDay(d, days > -7 ? { weekday: "long" } : { month: "short", day: "numeric" }) ?? "";
}

export function dinnerStage({ dinner, userId, isHost, attempts, answer, rated, average, now }: {
  dinner: DinnerDates & { ratingsOpenUntil: string | null; hasPlace: boolean };
  userId: string;
  /** Hosting or cohosting */
  isHost: boolean;
  attempts: Attempt[];
  answer: "going" | "not_going" | null;
  /** This person has rated it */
  rated: boolean;
  /** null when nobody has */
  average: number | null;
  now: Date;
}): DinnerStage {
  if (dinner.status === "cancelled") return { moment: "cancelled", heading: "This one's off", button: "plan" };

  if (dinner.status === "completed") {
    const open = dinner.hasPlace && !!dinner.ratingsOpenUntil && new Date(dinner.ratingsOpenUntil) > now;
    if (open && !rated) {
      return answer === "not_going"
        ? { moment: "missed", heading: `Dinner was ${dayPassed(dinner, now)}`, button: "plan" }
        : { moment: "rate", heading: "How was it?", button: "rate" };
    }
    return {
      moment: open ? "rated" : "closed",
      heading: average === null ? "Nobody rated this one" : `${scoreText(average)} out of 5`,
      button: "plan",
    };
  }

  const days = daysUntilDinner(dinner, now);
  if (days !== null && days < 0) {
    return { moment: "passed", heading: `Dinner was ${dayPassed(dinner, now)}`, button: isHost && dinner.hasPlace ? "finish" : null };
  }

  const time = dinnerTime(dinner);
  if (time && days !== null) {
    if (days === 0) {
      const hour = Number(isoToZonedInput(time, resolveTimeZone(dinner.timezone)).slice(11, 13));
      return { moment: "today", heading: hour < 17 ? "It's today" : "It's tonight", button: "directions" };
    }
    return { moment: "booked", heading: days === 1 ? "Tomorrow" : `${days} days to go`, button: "calendar" };
  }

  const mine = attempts.find((attempt) => attempt.userId === userId)?.status;
  if (mine === "waitlisted") return { moment: "waiting", heading: "On the waitlist", button: "got-table" };
  // "succeeded" is someone who said they got a table, and never filled in the details
  if (mine === "attempting" || mine === "succeeded") return { moment: "trying", heading: "You're on table duty", button: "got-table" };
  const someoneElse = attempts.some((attempt) => attempt.status !== "abandoned");
  return { moment: "open", heading: "Dinner's on", button: someoneElse ? null : "book" };
}

/** Who else is working on a table: "Jordan is on the waitlist. Sam is trying to book a table." */
export function bookingStatus(attempts: (Attempt & { name: string })[], userId: string): string | null {
  const others = attempts.filter((attempt) => attempt.userId !== userId);
  const line = (statuses: string[], doing: string) => {
    const names = others.filter((attempt) => statuses.includes(attempt.status)).map((attempt) => attempt.name);
    return names.length > 0 ? `${listWith("and", names)} ${names.length === 1 ? "is" : "are"} ${doing}.` : null;
  };
  return [line(["waitlisted"], "on the waitlist"), line(["attempting", "succeeded"], "trying to book a table")].filter(Boolean).join(" ") || null;
}

/** "Table for 4, but 6 are coming." */
export function seatsProblem(seats: number | null, coming: number): string | null {
  if (!seats || coming === 0 || seats === coming) return null;
  return `Table for ${seats}, but ${coming === 1 ? "1 person is" : `${coming} are`} coming.`;
}
