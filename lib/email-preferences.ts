// Every email people can turn off. "Your emails" and the unsubscribe page both use this list,
// so a new kind of email only needs adding here.
// Stored in users.email_notifications, where a missing key means on.
export const EMAIL_PREFERENCES = [
  { key: "voting_open",           group: "Planning",     label: "Time to vote",        desc: "New nights or places to pick from" },
  { key: "restaurant_picked",     group: "Planning",     label: "Place picked",        desc: "Where you're going, and are you in?" },
  { key: "reservation_confirmed", group: "Your dinners", label: "Table booked",        desc: "The time, the place and the map" },
  { key: "dinner_reminder",       group: "Your dinners", label: "Reminder",            desc: "The day before" },
  { key: "dinner_cancelled",      group: "Your dinners", label: "Dinner cancelled",    desc: "So you don't show up alone" },
  { key: "rating_prompt",         group: "Your dinners", label: "Rate it",             desc: "After the dinner" },
  { key: "open_seat_posted",      group: "Spare seats",  label: "A seat is free",      desc: "Someone in your club can't use theirs" },
  { key: "open_seat_update",      group: "Spare seats",  label: "Answers about seats", desc: "When you ask for one, or offer one" },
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
