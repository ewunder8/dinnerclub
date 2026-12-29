import {
  dayWhen, momentWhen, type When, sendBooked, sendCancelled, sendChanged, sendNewDinner, sendNightSet, sendPlacePicked, sendRatingPrompt, sendReminder,
} from "@/lib/email";
import { clubRecipients, emailEach, guestRecipients } from "@/lib/email-recipients";
import { loadNightPoll } from "@/lib/dinner-nights";
import { firstName } from "@/lib/member-name";
import { directionsUrl } from "@/lib/place-links";
import { createAdminClient } from "@/lib/supabase/admin";

// Every email about a dinner, for clubs and one-offs. Call these after saving, inside
// runInBackground(). They read the dinner fresh, so they can't disagree with what was saved.

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app";

async function loadDinner(dinnerId: string) {
  const admin = createAdminClient();
  const { data: dinner } = await admin
    .from("dinners")
    .select("id, club_id, title, emoji, target_date, reservation_datetime, timezone, party_size, reserved_by, winning_restaurant_place_id")
    .eq("id", dinnerId)
    .single()
    .throwOnError();

  const [{ data: club }, { data: place }, { data: noes }] = await Promise.all([
    dinner.club_id ? admin.from("clubs").select("name, emoji, color").eq("id", dinner.club_id).single() : { data: null },
    dinner.winning_restaurant_place_id
      ? admin.from("restaurant_cache").select("place_id, name, address").eq("place_id", dinner.winning_restaurant_place_id).maybeSingle()
      : { data: null },
    admin.from("rsvps").select("user_id").eq("dinner_id", dinnerId).eq("status", "not_going"),
  ]);

  const { club_id: clubId, target_date: night, reservation_datetime: booked, timezone } = dinner;
  return {
    admin,
    dinner,
    clubId,
    club: club ?? { name: dinner.title ?? "Dinner", emoji: dinner.emoji, oneOff: true },
    place,
    // A club's night is a plain day until it's booked. A one-off's is always a real moment
    when: booked || (night && !clubId) ? momentWhen((booked ?? night)!, timezone) : night ? dayWhen(night) : null,
    /** Said No, so they don't need to hear about the table */
    notComing: (noes ?? []).map((r) => r.user_id),
    url: `${appUrl()}${clubId ? `/clubs/${clubId}` : ""}/dinners/${dinnerId}`,
    planUrl: `${appUrl()}${clubId ? `/clubs/${clubId}` : ""}/dinners/new`,
  };
}

async function nameOf(admin: ReturnType<typeof createAdminClient>, userId: string | null): Promise<string | null> {
  if (!userId) return null;
  const { data } = await admin.from("users").select("name, email").eq("id", userId).maybeSingle();
  return data && firstName(data);
}

/** To everyone but whoever sent it, who doesn't need telling */
export async function emailNewDinner(dinnerId: string, hostId: string) {
  const { admin, clubId, club, url } = await loadDinner(dinnerId);
  if (!clubId) return;
  const [people, poll, hostName] = await Promise.all([
    clubRecipients(admin, clubId, "voting_open", [hostId]), loadNightPoll(admin, dinnerId), nameOf(admin, hostId),
  ]);
  if (!poll) return;
  await emailEach(people, (to) => sendNewDinner(to, { club, hostName: hostName ?? "Your host", nights: poll.nights.map((n) => n.date), url }));
}

export async function emailNightSet(dinnerId: string, hostId: string) {
  const { admin, clubId, club, when, url } = await loadDinner(dinnerId);
  if (!clubId || !when) return;
  const [people, { data: options }] = await Promise.all([
    clubRecipients(admin, clubId, "voting_open", [hostId]),
    admin.from("poll_options").select("place_id").eq("dinner_id", dinnerId).is("removed_at", null).order("created_at"),
  ]);
  const ids = (options ?? []).map((o) => o.place_id);
  const { data: places } = ids.length > 0 ? await admin.from("restaurant_cache").select("place_id, name").in("place_id", ids) : { data: [] };
  const names = ids.flatMap((id) => places?.find((p) => p.place_id === id)?.name ?? []);
  await emailEach(people, (to) => sendNightSet(to, { club, when, places: names, url }));
}

export async function emailPlacePicked(dinnerId: string, hostId: string) {
  const { admin, clubId, club, place, when, url } = await loadDinner(dinnerId);
  if (!clubId || !place) return;
  const people = await clubRecipients(admin, clubId, "restaurant_picked", [hostId]);
  await emailEach(people, (to) => sendPlacePicked(to, { club, place, when, url }));
}

/** A club's table is booked, or a one-off's guest list is closed. Whoever did it gets it too, for their calendar */
export async function emailBooked(dinnerId: string) {
  const { admin, dinner, clubId, club, place, when, notComing, url } = await loadDinner(dinnerId);
  if (clubId) {
    const [people, bookedBy] = await Promise.all([
      clubRecipients(admin, clubId, "reservation_confirmed", notComing), nameOf(admin, dinner.reserved_by),
    ]);
    await emailEach(people, (to) => sendBooked(to, { club, place, when, partySize: dinner.party_size ?? people.length, bookedBy, url }));
    return;
  }
  const [people, { data: going }] = await Promise.all([
    guestRecipients(admin, dinnerId, "reservation_confirmed", ["going"]),
    admin.from("rsvps").select("plus_ones").eq("dinner_id", dinnerId).eq("status", "going"),
  ]);
  const partySize = (going ?? []).reduce((sum, r) => sum + 1 + (r.plus_ones ?? 0), 0);
  await emailEach(people, (to) => sendBooked(to, { club, place, when, partySize, bookedBy: null, url }));
}

/** What a dinner said before it was changed. Read it before saving */
export type Before = { when: When | null; placeName: string | null };

export async function dinnerBefore(dinnerId: string): Promise<Before> {
  const { when, place } = await loadDinner(dinnerId);
  return { when, placeName: place?.name ?? null };
}

/** Everyone who hears about a change: not people who said No, or whoever is making it */
async function changeRecipients({ admin, dinner, clubId, notComing }: Awaited<ReturnType<typeof loadDinner>>, changedById: string) {
  return clubId
    ? clubRecipients(admin, clubId, "reservation_confirmed", [...notComing, changedById])
    : guestRecipients(admin, dinner.id, "reservation_confirmed", ["going", "maybe"], [changedById]);
}

/** For "5 people will get an email about the change." */
export async function countChangeEmails(dinnerId: string, changedById: string): Promise<number> {
  return (await changeRecipients(await loadDinner(dinnerId), changedById)).length;
}

export async function emailChanged(dinnerId: string, before: Before, changedById: string) {
  const loaded = await loadDinner(dinnerId);
  const { admin, dinner, club, place, when, url } = loaded;
  // Something was saved, but it reads the same
  if (when?.long === before.when?.long && (place?.name ?? null) === before.placeName) return;
  const [people, changedBy] = await Promise.all([changeRecipients(loaded, changedById), nameOf(admin, changedById)]);
  await emailEach(people, (to) => sendChanged(to, { club, place, when, before, changedBy, partySize: dinner.party_size, url }));
}

/** The day before. Returns how many went out, for the daily job's log */
export async function emailReminder(dinnerId: string): Promise<{ sent: number; failed: number }> {
  const { admin, dinner, clubId, club, place, when, notComing, url } = await loadDinner(dinnerId);
  if (!place || !when?.time) return { sent: 0, failed: 0 };
  const people = clubId
    ? await clubRecipients(admin, clubId, "dinner_reminder", notComing)
    : await guestRecipients(admin, dinnerId, "dinner_reminder", ["going"]);
  return emailEach(people, (to) =>
    sendReminder(to, { club, place, when, partySize: dinner.party_size, directionsUrl: directionsUrl(place.name, place.place_id), url }));
}

export async function emailRatingPrompt(dinnerId: string) {
  const { admin, clubId, club, place, when, notComing, url } = await loadDinner(dinnerId);
  if (!place) return;
  const people = clubId
    ? await clubRecipients(admin, clubId, "rating_prompt", notComing)
    : await guestRecipients(admin, dinnerId, "rating_prompt", ["going"]);
  await emailEach(people, (to) => sendRatingPrompt(to, { club, place, when, url }));
}

/** To everyone, even people who said No, but not whoever called it off */
export async function emailCancelled(dinnerId: string, cancelledById: string) {
  const { admin, clubId, club, place, when, planUrl } = await loadDinner(dinnerId);
  const [people, cancelledBy] = await Promise.all([
    clubId
      ? clubRecipients(admin, clubId, "dinner_cancelled", [cancelledById])
      : guestRecipients(admin, dinnerId, "dinner_cancelled", ["going", "maybe"], [cancelledById]),
    nameOf(admin, cancelledById),
  ]);
  await emailEach(people, (to) => sendCancelled(to, { club, place, when, cancelledBy, url: planUrl }));
}
