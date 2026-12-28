// Every email people can turn off. The profile toggles and the unsubscribe
// page both use this list, so a new kind of email only needs adding here.
// Stored in users.email_notifications, where a missing key means on.
export const EMAIL_PREFERENCES = [
  { key: "reservation_confirmed", label: "Reservation confirmed", desc: "When a club dinner is confirmed" },
  { key: "dinner_reminder",       label: "Dinner reminder",       desc: "The day before your dinner" },
  { key: "voting_open",           label: "Voting open",           desc: "When voting opens on a dinner" },
  { key: "restaurant_picked",     label: "Restaurant picked",     desc: "When the restaurant is chosen for a club dinner" },
  { key: "rating_prompt",         label: "Dinner rating prompt",  desc: "When a dinner wraps up and ratings open" },
  { key: "open_seat_posted",      label: "Open seat available",   desc: "When a club member posts a spare seat" },
  { key: "open_seat_update",      label: "Seat request updates",  desc: "Requests on your seat, or replies to yours" },
  { key: "dinner_cancelled",      label: "Dinner cancelled",      desc: "When an upcoming dinner is cancelled" },
] as const;

export type EmailPreferenceKey = (typeof EMAIL_PREFERENCES)[number]["key"];
