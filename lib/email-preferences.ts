// Every email people can turn off. The profile toggles and the unsubscribe
// page both use this list, so a new kind of email only needs adding here.
// Stored in users.email_notifications, where a missing key means on.
export const EMAIL_PREFERENCES = [
  { key: "reservation_confirmed", label: "Reservation confirmed", desc: "When a dinner is booked or settled" },
  { key: "dinner_reminder",       label: "Dinner reminder",       desc: "The day before your dinner" },
  { key: "voting_open",           label: "Planning a dinner",     desc: "When there are nights to pick or places to vote on" },
  { key: "restaurant_picked",     label: "Restaurant picked",     desc: "When the restaurant is chosen for a club dinner" },
  { key: "rating_prompt",         label: "Dinner rating prompt",  desc: "When a dinner wraps up and ratings open" },
  { key: "open_seat_posted",      label: "Open seat available",   desc: "When a club member posts a spare seat" },
  { key: "open_seat_update",      label: "Seat request updates",  desc: "Requests on your seat, or replies to yours" },
  { key: "dinner_cancelled",      label: "Dinner cancelled",      desc: "When an upcoming dinner is cancelled" },
] as const;

export type EmailPreferenceKey = (typeof EMAIL_PREFERENCES)[number]["key"];

export type EmailPerson = { id: string; email: string; email_notifications?: unknown };

/** Leaves out people who turned this email off, and anyone in `skip` */
export function peopleToEmail<P extends EmailPerson>(people: (P | null | undefined)[], key: EmailPreferenceKey, skip: string[] = []): P[] {
  return people.filter((person): person is P => {
    if (!person?.email || skip.includes(person.id)) return false;
    return (person.email_notifications as Record<string, boolean> | null | undefined)?.[key] !== false;
  });
}
