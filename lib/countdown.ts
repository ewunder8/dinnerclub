// ============================================================
// DinnerClub — Countdown & Ratings Helpers
// Pure functions — no Supabase calls here.
// ============================================================

import { browserTimeZone, calendarDaysUntil, formatInZone, validTimeZone } from "@/lib/timezone";

// ============================================================
// Countdown
// ============================================================

export type UrgencyLevel = "far" | "soon" | "imminent" | "past";

export type CountdownResult = {
  label: string;       // e.g. "3 days" / "Tomorrow" / "Tonight in 2h 30m"
  urgency: UrgencyLevel;
  daysUntil: number;   // negative if past
};

/**
 * Derive a human-readable countdown and urgency level from a reservation datetime.
 * Pass the dinner's time zone; without one, days are counted in the runtime's zone
 * (the viewer's in a browser, UTC on the server).
 */
export function getCountdown(reservationDatetime: string, timeZone?: string | null): CountdownResult {
  const now = new Date();
  const then = new Date(reservationDatetime);
  const diffMs = then.getTime() - now.getTime();
  const diffHours = diffMs / (1000 * 60 * 60);

  // Use calendar-day difference so "Tomorrow" means the next calendar day,
  // not "within 24–48 hours" (which could be 2 days away by date).
  const calendarDays = calendarDaysUntil(reservationDatetime, validTimeZone(timeZone) ?? browserTimeZone(), now);

  if (diffMs < 0) {
    // Past
    const daysAgo = Math.ceil(Math.abs(diffHours) / 24);
    return {
      label: daysAgo <= 1 ? "Last night" : `${daysAgo} days ago`,
      urgency: "past",
      daysUntil: -daysAgo,
    };
  }

  if (calendarDays === 0) {
    // Today — imminent
    const hours = Math.floor(diffHours);
    const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
    let label = "Today";
    if (hours > 0 && minutes > 0) label += ` · ${hours}h ${minutes}m`;
    else if (hours > 0) label += ` · ${hours}h`;
    else if (minutes > 0) label += ` · ${minutes}m`;
    return { label, urgency: "imminent", daysUntil: 0 };
  }

  if (calendarDays === 1) {
    return { label: "Tomorrow", urgency: "imminent", daysUntil: 1 };
  }

  if (calendarDays <= 7) {
    return { label: `${calendarDays} days`, urgency: "soon", daysUntil: calendarDays };
  }

  return { label: `${calendarDays} days`, urgency: "far", daysUntil: calendarDays };
}

/**
 * Full formatted reservation time.
 * e.g. "Saturday, June 14 at 7:30 PM"
 */
export function formatReservationTime(reservationDatetime: string, timeZone?: string | null): string {
  return formatInZone(reservationDatetime, validTimeZone(timeZone) ?? browserTimeZone(), {
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

// ============================================================
// Ratings
// ============================================================

/** True if the 48-hour post-dinner rating window is still open. */
export function isRatingWindowOpen(ratingsOpenUntil: string | null): boolean {
  if (!ratingsOpenUntil) return false;
  return new Date(ratingsOpenUntil) > new Date();
}

export const RATING_TAGS = [
  "Great for groups",
  "Hidden gem",
  "Loud / lively",
  "Romantic",
  "Good value",
  "Special occasion",
  "Cozy",
  "Trendy",
  "Service was excellent",
  "Worth the hype",
] as const;

export type RatingTag = (typeof RATING_TAGS)[number];

/** Convert a numeric score (1–5) to a star string. */
export function scoreToStars(score: number): string {
  const filled = Math.round(score);
  return "★".repeat(filled) + "☆".repeat(5 - filled);
}

/** Returns a validation error string, or null if valid. */
export function validateRating(data: { overall_score: number | null }): string | null {
  if (!data.overall_score || data.overall_score < 1 || data.overall_score > 5) {
    return "Overall rating is required.";
  }
  return null;
}

/**
 * Percentage of raters who would return.
 * Returns 0 if no ratings yet.
 */
export function wouldReturnPct(summary: {
  would_return_count: number;
  rating_count: number;
}): number {
  if (summary.rating_count === 0) return 0;
  return Math.round((summary.would_return_count / summary.rating_count) * 100);
}
