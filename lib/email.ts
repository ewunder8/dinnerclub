import { layOut, type Email, type EmailClub } from "@/lib/email-layout";
import { formatNight } from "@/lib/nights";
import { shortAddress } from "@/lib/place-text";
import { formatInZone } from "@/lib/timezone";

const FROM = "dinnerclub <noreply@dinnerclub.app>";
const API_URL = "https://api.resend.com/emails";

async function send(to: string, { subject, html, text }: Email, retries = 4): Promise<unknown> {
  const res = await fetch(API_URL, {
    method: "POST",
    cache: "no-store", // Next.js can cache POSTs too, which would silently skip a repeat email
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to, subject, html, text }),
  }).catch((error) => {
    console.error("Email failed: couldn't reach Resend", error);
    throw error;
  });

  // Resend allows a limited number of requests per second, so a big group can hit the cap
  if (res.status === 429 && retries > 0) {
    const waitSeconds = Math.min(Number(res.headers.get("retry-after") ?? 1) || 0, 5);
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000 + Math.random() * 250));
    return send(to, { subject, html, text }, retries - 1);
  }

  if (!res.ok) {
    const body = await res.text();
    // Callers use allSettled, so log here or the failure is never seen
    console.error(`Email failed: Resend ${res.status}: ${body}`);
    throw new Error(`Resend error ${res.status}: ${body}`);
  }

  return res.json();
}

// ─── What the emails need ─────────────────────────────────────

/** Someone who can turn this email off, from lib/email-recipients.ts */
export type Recipient = { email: string; stopUrl: string };

type Place = { name: string; address: string | null };

export type When = { long: string; short: string; time: string | null };

/** A booked table, or a one-off's night: a real moment */
export function momentWhen(iso: string, timeZone: string | null): When {
  const format = (options: Intl.DateTimeFormatOptions) => formatInZone(iso, timeZone, options);
  const time = format({ hour: "numeric", minute: "2-digit" });
  return {
    long: `${format({ weekday: "long", month: "short", day: "numeric" })}, ${time}`,
    short: `${format({ weekday: "short", month: "short", day: "numeric" })} at ${time}`,
    time,
  };
}

/** A club's night before it's booked: a plain day, "YYYY-MM-DD" or a target_date */
export function dayWhen(day: string): When {
  const format = (weekday: "long" | "short") => formatInZone(`${day.slice(0, 10)}T12:00:00Z`, "UTC", { weekday, month: "short", day: "numeric" });
  return { long: format("long"), short: format("short"), time: null };
}

const at = ({ name, address }: Place) => ({ where: name, address: shortAddress(address) });
const people = (count: number) => (count === 1 ? "1 person" : `${count} people`);
const inClub = (club: EmailClub) =>
  club.oneOff ? `You're getting this because you're on the list for ${club.name}.` : `You're getting this because you're in ${club.name}.`;

// ─── The emails ───────────────────────────────────────────────

export function sendInviteToClub(to: string, { inviterName, club, memberCount, city, worksUntil, url }: {
  inviterName: string; club: EmailClub; memberCount: number; city: string | null; worksUntil: string; url: string;
}) {
  return send(to, layOut({
    subject: `${inviterName} invited you to ${club.name}`,
    heading: `${inviterName} wants you at the table.`,
    say: `${club.name} is a group of friends who eat out together. Join, and you'll help pick the night and the place.`,
    card: { club, extra: [people(memberCount), city].filter(Boolean).join(", ") },
    button: { label: `Join ${club.name}`, url },
    why: `${inviterName} typed in your email to send this. The link works until ${worksUntil}.`,
  }));
}

export function sendMemberJoined(to: string, { memberName, club, memberCount, url }: {
  memberName: string; club: EmailClub; memberCount: number; url: string;
}) {
  return send(to, layOut({
    subject: `${memberName} joined ${club.name}`,
    heading: `${memberName} is in.`,
    card: { club, extra: `That makes ${memberCount} of you` },
    button: { label: "See your club", url },
    why: `You're getting this because you own ${club.name}.`,
  }));
}

export function sendNewDinner(to: Recipient, { club, hostName, nights, url }: {
  club: EmailClub; hostName: string; nights: string[]; url: string;
}) {
  return send(to.email, layOut({
    subject: nights.length === 1 ? `Can you make it on ${dayWhen(nights[0]).long}?` : "Which nights work for you?",
    heading: `${hostName} is planning a dinner.`,
    card: { club, extra: nights.length === 1 ? "Can you make it?" : "Say which nights you can make", rows: nights.map((night) => formatNight(night)) },
    button: { label: nights.length === 1 ? "Say if you can" : "Pick your nights", url },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendNightSet(to: Recipient, { club, when, places, url }: {
  club: EmailClub; when: When; places: string[]; url: string;
}) {
  return send(to.email, layOut({
    subject: `It's on: ${club.name}, ${when.long}`,
    heading: "The night is set. Now, where?",
    card: { club, when: when.long, rows: places },
    button: { label: places.length > 0 ? "Vote" : "Suggest a place", url },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendPlacePicked(to: Recipient, { club, place, when, url }: {
  club: EmailClub; place: Place; when: When | null; url: string;
}) {
  return send(to.email, layOut({
    subject: `We're going to ${place.name}. Are you in?`,
    heading: `${place.name} won.`,
    card: { club, when: when?.long, ...at(place) },
    button: { label: "Say if you're coming", url },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

/** A table is booked, or a one-off's guest list is closed */
export function sendBooked(to: Recipient, { club, place, when, partySize, bookedBy, url }: {
  club: EmailClub; place: Place | null; when: When | null; partySize: number; bookedBy: string | null; url: string;
}) {
  const what = [place?.name ?? club.name, when?.short].filter(Boolean).join(", ");
  return send(to.email, layOut({
    subject: `${club.oneOff ? "It's on" : "Booked"}: ${what}`,
    heading: club.oneOff ? "It's settled." : "We have a table.",
    card: {
      club, when: when?.long, ...(place && at(place)),
      extra: club.oneOff
        ? (partySize === 1 ? "1 person is coming" : `${partySize} people are coming`)
        : `Table for ${partySize}${bookedBy ? `, booked by ${bookedBy}` : ""}`,
    },
    button: { label: "Add to my calendar", url: `${url}?calendar=1` },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

/** The night, time or place moved after it was set. Goes to whoever gets "Booked" */
export function sendChanged(to: Recipient, { club, place, when, before, changedBy, partySize, url }: {
  club: EmailClub; place: Place | null; when: When | null; before: { when: When | null; placeName: string | null };
  changedBy: string | null; partySize: number | null; url: string;
}) {
  const oldNight = before.when && before.when.long !== when?.long ? ` ${before.when.long}` : "";
  const oldPlace = before.placeName && before.placeName !== place?.name ? ` at ${before.placeName}` : "";
  return send(to.email, layOut({
    subject: `Changed: ${[place?.name ?? club.name, when?.short].filter(Boolean).join(", ")}`,
    heading: "The plan has changed.",
    say: [changedBy && `${changedBy} moved it.`, (oldNight || oldPlace) && `It was${oldNight}${oldPlace}.`].filter(Boolean).join(" "),
    card: { club, when: when?.long, ...(place && at(place)), extra: partySize && !club.oneOff ? `Table for ${partySize}` : null },
    // A night without a time isn't ready for a calendar
    button: when?.time ? { label: "Add to my calendar", url: `${url}?calendar=1` } : { label: "See the dinner", url },
    also: [{ label: "I can't make it", url: `${url}?answer=no` }],
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendReminder(to: Recipient, { club, place, when, partySize, directionsUrl, url }: {
  club: EmailClub; place: Place; when: When; partySize: number | null; directionsUrl: string; url: string;
}) {
  return send(to.email, layOut({
    subject: `Tomorrow, ${when.time}: ${place.name}`,
    heading: "See you tomorrow.",
    card: { club, when: when.long, ...at(place), extra: partySize && !club.oneOff ? `Table for ${partySize}` : null },
    button: { label: "Get directions", url: directionsUrl },
    also: [{ label: "See the dinner", url }, { label: "I can't make it", url: `${url}?answer=no` }],
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendRatingPrompt(to: Recipient, { club, place, when, url }: {
  club: EmailClub; place: Place; when: When | null; url: string;
}) {
  return send(to.email, layOut({
    subject: `How was ${place.name}?`,
    heading: `How was ${place.name}?`,
    say: "Tap a number, then save it. You have 7 days.",
    card: { club, when: when?.long, ...at(place) },
    scores: { links: [1, 2, 3, 4, 5].map((n) => ({ label: String(n), url: `${url}?stars=${n}` })), low: "Not for us", high: "One of the best" },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendCancelled(to: Recipient, { club, place, when, cancelledBy, url }: {
  club: EmailClub; place: Place | null; when: When | null; cancelledBy: string | null; url: string;
}) {
  return send(to.email, layOut({
    subject: `Cancelled: ${[club.name, when?.long].filter(Boolean).join(", ")}`,
    heading: "This dinner is off.",
    say: `${cancelledBy ? `${cancelledBy} called it off. ` : ""}You don't need to do anything.`,
    card: { club, off: true, when: when?.long, ...(place && at(place)) },
    button: { label: "Plan another one", url },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendSeatsOffered(to: Recipient, { club, posterName, seats, restaurantName, when, note, url }: {
  club: EmailClub; posterName: string; seats: number; restaurantName: string; when: When; note: string | null; url: string;
}) {
  const spare = seats === 1 ? "1 spare seat" : `${seats} spare seats`;
  return send(to.email, layOut({
    subject: `${spare} at ${restaurantName}, ${when.short.split(" at ")[0]}`,
    heading: `${posterName} has ${seats === 1 ? "a seat" : `${seats} seats`} to give away.`,
    card: { club, when: when.long, where: restaurantName, extra: note },
    button: { label: "Ask for a seat", url },
    why: inClub(club),
    stopUrl: to.stopUrl,
  }));
}

export function sendSeatWanted(to: Recipient, { club, requesterName, restaurantName, when, url }: {
  club: EmailClub; requesterName: string; restaurantName: string; when: When; url: string;
}) {
  return send(to.email, layOut({
    subject: `${requesterName} wants your seat at ${restaurantName}`,
    heading: `${requesterName} wants your seat.`,
    card: { club, when: when.long, where: restaurantName },
    button: { label: `Answer ${requesterName}`, url },
    why: "You're getting this because you offered a seat.",
    stopUrl: to.stopUrl,
  }));
}

export type SeatAnswer = "given" | "taken" | "no" | "off";

const SEAT_ANSWERS: Record<SeatAnswer, { subject: (place: string) => string; heading: string; say: (poster: string) => string }> = {
  given: { subject: (place) => `The seat at ${place} is yours`, heading: "You got the seat.", say: (poster) => `${poster} is expecting you.` },
  taken: { subject: (place) => `The seat at ${place} is taken`, heading: "Someone else got this one.", say: (poster) => `${poster} gave it to someone else. You'll hear about the next one.` },
  no: { subject: (place) => `About the seat at ${place}`, heading: "Not this time.", say: (poster) => `${poster} said no this time. You'll hear about the next one.` },
  off: { subject: (place) => `The seat at ${place} is off`, heading: "This one's off.", say: (poster) => `${poster} took the offer down. You'll hear about the next one.` },
};

export function sendSeatAnswer(to: Recipient, { club, answer, posterName, restaurantName, when, url }: {
  club: EmailClub; answer: SeatAnswer; posterName: string; restaurantName: string; when: When; url: string;
}) {
  const { subject, heading, say } = SEAT_ANSWERS[answer];
  const given = answer === "given";
  return send(to.email, layOut({
    subject: subject(restaurantName),
    heading,
    say: say(posterName),
    card: { club, off: !given, when: when.long, where: restaurantName },
    button: { label: given ? "Add to my calendar" : "Plan a dinner", url },
    why: "You're getting this because you asked for a seat.",
    stopUrl: to.stopUrl,
  }));
}
