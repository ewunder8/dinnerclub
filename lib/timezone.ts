// ============================================================
// DinnerClub — Time zone helpers
// The server runs in UTC, so anything it formats needs an explicit zone.
//
// Two kinds of dates:
//  - Moments (reservation_datetime, one-off target_date): format in the
//    dinner's zone with formatInZone().
//  - Plain days (club target_date): the same day for everyone. Store with
//    dateOnlyToTimestamp(), format with formatTargetDay().
// ============================================================

export const DEFAULT_TIME_ZONE = "America/Chicago";

/** Returns the zone if it's a real IANA name, otherwise null. */
export function validTimeZone(timeZone: string | null | undefined): string | null {
  if (!timeZone) return null;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return null;
  }
}

/** The dinner's zone, or the default when it's missing or invalid. */
export function resolveTimeZone(timeZone: string | null | undefined): string {
  return validTimeZone(timeZone) ?? DEFAULT_TIME_ZONE;
}

/** The viewer's own zone. Only meaningful in the browser. */
export function browserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export function formatInZone(
  iso: string,
  timeZone: string | null | undefined,
  options: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat("en-US", { ...options, timeZone: resolveTimeZone(timeZone) }).format(new Date(iso));
}

/** "YYYY-MM-DD" → noon UTC, which is that same day almost everywhere. */
export function dateOnlyToTimestamp(date: string): string {
  return `${date}T12:00:00.000Z`;
}

/** Format a club dinner's target_date, which is a plain day rather than a moment. */
export function formatTargetDay(value: string, options: Intl.DateTimeFormatOptions): string {
  return formatInZone(value, "UTC", options);
}

/** Minutes-precision wall time in a zone as "YYYY-MM-DDTHH:mm" (datetime-local format). */
export function isoToZonedInput(iso: string, timeZone: string): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone, hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    }).formatToParts(new Date(iso)).map((p) => [p.type, p.value])
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** Wall time typed for a zone ("YYYY-MM-DDTHH:mm") → the actual moment. */
export function zonedTimeToIso(wallTime: string, timeZone: string): string {
  const target = new Date(`${wallTime}Z`).getTime();
  const offsetAt = (ms: number) =>
    new Date(`${isoToZonedInput(new Date(ms).toISOString(), timeZone)}Z`).getTime() - ms;
  // The second pass corrects for a clock change between the guess and the target
  const guess = target - offsetAt(target);
  return new Date(target - offsetAt(guess)).toISOString();
}

/** Calendar day in a zone as a day number, so days can be subtracted. */
function dayNumber(date: Date, timeZone: string): number {
  return Date.parse(`${isoToZonedInput(date.toISOString(), timeZone).slice(0, 10)}T00:00:00Z`) / 86_400_000;
}

/** Whole calendar days from `now` to `iso`, counted in the given zone. */
export function calendarDaysUntil(iso: string, timeZone: string, now: Date = new Date()): number {
  return dayNumber(new Date(iso), timeZone) - dayNumber(now, timeZone);
}

/** The same for a club night, which is a plain day: 0 while it's still that day in the dinner's zone, negative once it's over. */
export function daysUntilTargetDay(value: string, timeZone: string | null | undefined, now: Date = new Date()): number {
  return dayNumber(new Date(value), "UTC") - dayNumber(now, resolveTimeZone(timeZone));
}

export function isTomorrowInZone(iso: string, timeZone: string | null | undefined, now: Date = new Date()): boolean {
  return calendarDaysUntil(iso, resolveTimeZone(timeZone), now) === 1;
}

/** "7:30 PM" from "19:30" */
export function formatClock(time: string): string {
  return formatInZone(`1970-01-01T${time}:00Z`, "UTC", { hour: "numeric", minute: "2-digit" });
}
