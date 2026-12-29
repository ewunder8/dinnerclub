"use server";

// Getting a table for a club dinner, once its place is picked.
import { runInBackground } from "@/lib/background";
import { bookedTime } from "@/lib/dinner-changes";
import { dinnerBefore, emailBooked, emailChanged } from "@/lib/dinner-emails";
import { visitDinner, type DinnerVisit } from "@/lib/dinner-host";
import { memberName } from "@/lib/member-name";
import { listWith } from "@/lib/nights";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Dinner } from "@/lib/supabase/database.types";
import { dateOnlyToTimestamp, formatInZone, validTimeZone } from "@/lib/timezone";

type Result = { error?: string };
export type Platform = NonNullable<Dinner["reservation_platform"]>;

const NOT_SAVED = "That wasn't saved. Try again.";
const NO_TABLE_YET = ["polling", "seeking_reservation", "waitlisted"] as const;
const PLATFORMS: Platform[] = ["resy", "opentable", "tock", "other"];
const MAX_SEATS = 50;

/** The dinner, if it still needs a table. Otherwise says why not. */
async function visitUnbooked(dinnerId: string): Promise<(DinnerVisit & { clubId: string }) | { error: string }> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { dinner } = visit;
  if (!dinner.club_id) return { error: "Only club dinners have a table to book." };
  if (dinner.status === "confirmed") return { error: await alreadyBooked(visit) };
  if (!(NO_TABLE_YET as readonly string[]).includes(dinner.status)) return { error: "This dinner is over." };
  if (dinner.planning_stage !== "winner") return { error: "The place is being voted on again." };
  return { ...visit, clubId: dinner.club_id };
}

/** "Jordan already booked Little Harbor for 7:30 PM." */
async function alreadyBooked({ supabase, dinner, userId }: DinnerVisit): Promise<string> {
  const [{ data: booker }, { data: place }] = await Promise.all([
    supabase.from("users").select("name, email").eq("id", dinner.reserved_by ?? "").maybeSingle(),
    supabase.from("restaurant_cache").select("name").eq("place_id", dinner.winning_restaurant_place_id ?? "").maybeSingle(),
  ]);
  const who = dinner.reserved_by === userId ? "You" : booker ? memberName(booker) : "Someone";
  const time = dinner.reservation_datetime && formatInZone(dinner.reservation_datetime, dinner.timezone, { hour: "numeric", minute: "2-digit" });
  return `${who} already booked ${place?.name ?? "a table"}${time ? ` for ${time}` : ""}.`;
}

async function saveAttempt({ supabase, userId, dinner }: DinnerVisit, status: "attempting" | "waitlisted"): Promise<Result> {
  const { error } = await supabase
    .from("reservation_attempts")
    .upsert({ dinner_id: dinner.id, user_id: userId, status, notes: null }, { onConflict: "dinner_id,user_id" });
  return error ? { error: NOT_SAVED } : {};
}

/** "I'll book the table" */
export async function startBooking({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitUnbooked(dinnerId);
  return "error" in visit ? visit : saveAttempt(visit, "attempting");
}

/** "They're full. Join the waitlist" */
export async function joinWaitlist({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitUnbooked(dinnerId);
  if ("error" in visit) return visit;
  const { error } = await saveAttempt(visit, "waitlisted");
  if (error) return { error };
  const { error: statusError } = await visit.supabase.from("dinners").update({ status: "waitlisted" }).eq("id", dinnerId).in("status", NO_TABLE_YET);
  return statusError ? { error: NOT_SAVED } : {};
}

/** "I can't do it after all" */
export async function stopBooking({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitUnbooked(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId } = visit;
  const { error } = await supabase.from("reservation_attempts").update({ status: "abandoned" }).eq("dinner_id", dinnerId).eq("user_id", userId);
  if (error) return { error: NOT_SAVED };

  const { data: waiting, error: waitError } = await supabase.from("reservation_attempts").select("id").eq("dinner_id", dinnerId).eq("status", "waitlisted");
  if (waitError || waiting.length > 0) return {};
  const { error: statusError } = await supabase.from("dinners").update({ status: "seeking_reservation" }).eq("id", dinnerId).eq("status", "waitlisted");
  if (statusError) console.error("Couldn't take a dinner off the waitlist:", statusError.message);
  return {};
}

type Leaving = Result & {
  /** Someone else is still waiting for a table there. Ask, then call again with `sure` */
  stillWaiting?: string;
};

/** Checks that this person may leave the current place, and that nobody else is waiting there */
async function mayLeavePlace(visit: DinnerVisit & { clubId: string }, sure: boolean): Promise<Leaving> {
  const { supabase, userId, dinner, isHost, clubId } = visit;
  const [{ data: attempts, error }, { data: members }] = await Promise.all([
    supabase.from("reservation_attempts").select("user_id, status").eq("dinner_id", dinner.id).in("status", ["attempting", "waitlisted", "succeeded"]),
    supabase.from("club_members").select("user_id, users ( name, email )").eq("club_id", clubId),
  ]);
  if (error || !members) return { error: NOT_SAVED };
  if (!isHost && !attempts.some((a) => a.user_id === userId)) return { error: "Say you'll book the table first. Then you can switch places." };

  const waiting = members.filter((m) => m.user_id !== userId && attempts.some((a) => a.user_id === m.user_id && a.status === "waitlisted"));
  if (waiting.length === 0 || sure) return {};
  return { stillWaiting: `${listWith("and", waiting.map((m) => memberName(m.users)))} ${waiting.length === 1 ? "is" : "are"} still on the waitlist there.` };
}

/** Moves the dinner to another place people suggested. The wait at the old one is over. */
export async function switchPlace({ dinnerId, placeId, sure = false }: { dinnerId: string; placeId: string; sure?: boolean }): Promise<Leaving> {
  const visit = await visitUnbooked(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner } = visit;
  if (placeId === dinner.winning_restaurant_place_id) return {};

  const { data: options } = await supabase
    .from("poll_options").select("id").eq("dinner_id", dinnerId).eq("place_id", placeId).is("removed_at", null);
  if (!options?.length) return { error: "That place isn't on the list anymore." };

  const leaving = await mayLeavePlace(visit, sure);
  if (leaving.error || leaving.stillWaiting) return leaving;

  // Only from the place this person was looking at, so two people can't switch past each other
  const { data: switched, error } = await supabase
    .from("dinners")
    .update({ winning_restaurant_place_id: placeId, status: "seeking_reservation" })
    .eq("id", dinnerId)
    .in("status", NO_TABLE_YET)
    .eq("planning_stage", "winner")
    .eq("winning_restaurant_place_id", dinner.winning_restaurant_place_id ?? "")
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (switched.length === 0) return { error: "Someone just changed this dinner. Take another look." };

  // The access rules only let people change their own attempt, and the wait is over for everyone
  const attempts = () => createAdminClient().from("reservation_attempts");
  const [others, mine] = await Promise.all([
    attempts().update({ status: "abandoned" }).eq("dinner_id", dinnerId).eq("status", "waitlisted").neq("user_id", userId),
    attempts().update({ status: "attempting" }).eq("dinner_id", dinnerId).eq("status", "waitlisted").eq("user_id", userId),
  ]);
  if (others.error || mine.error) console.error("Couldn't end a wait:", (others.error ?? mine.error)?.message);
  return {};
}

/** None of the places suit: reopens the vote. Everyone's votes are kept. */
export async function voteAgain({ dinnerId, sure = false }: { dinnerId: string; sure?: boolean }): Promise<Leaving> {
  const visit = await visitUnbooked(dinnerId);
  if ("error" in visit) return visit;
  const leaving = await mayLeavePlace(visit, sure);
  if (leaving.error || leaving.stillWaiting) return leaving;

  const { data: reopened, error } = await visit.supabase
    .from("dinners")
    // An old deadline would close the vote again straight away
    .update({ status: "seeking_reservation", planning_stage: "restaurant_voting", voting_open: true, winning_restaurant_place_id: null, poll_closes_at: null })
    .eq("id", dinnerId)
    .in("status", NO_TABLE_YET)
    .eq("planning_stage", "winner")
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (reopened.length === 0) return { error: "Someone just changed this dinner. Take another look." };

  const { error: attemptError } = await createAdminClient()
    .from("reservation_attempts").update({ status: "abandoned" }).eq("dinner_id", dinnerId).neq("status", "abandoned");
  if (attemptError) console.error("Couldn't clear who was booking:", attemptError.message);
  return {};
}

export type Booking = {
  dinnerId: string;
  /** Where the table is. Refused if the dinner has moved since the page loaded */
  placeId: string;
  /** "YYYY-MM-DD" */
  night: string;
  /** "19:30" */
  time: string;
  /** Used when the dinner has no zone of its own */
  timeZone: string;
  seats: number;
  platform: Platform | null;
  confirmation: string;
};

/** The columns for a booking, or what's wrong with it */
function bookingColumns({ dinner }: DinnerVisit, booking: Booking) {
  const timezone = validTimeZone(dinner.timezone) ?? validTimeZone(booking.timeZone);
  const at = bookedTime(booking.night, booking.time, timezone, new Date());
  if (!at) return { error: "Pick a time, on a night that hasn't gone by." };
  if (!Number.isInteger(booking.seats) || booking.seats < 1 || booking.seats > MAX_SEATS) return { error: `A table is for 1 to ${MAX_SEATS} people.` };
  return {
    columns: {
      reservation_datetime: at,
      target_date: dateOnlyToTimestamp(booking.night),
      timezone,
      party_size: booking.seats,
      reservation_platform: booking.platform && PLATFORMS.includes(booking.platform) ? booking.platform : null,
      confirmation_number: String(booking.confirmation ?? "").trim().slice(0, 50) || null,
    },
  };
}

/** Puts a booked table on the card. The first one wins: a second person is told who booked, and nothing is replaced. */
export async function confirmReservation(booking: Booking): Promise<Result> {
  const { dinnerId, placeId } = booking;
  const visit = await visitUnbooked(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId } = visit;
  const { columns, error: problem } = bookingColumns(visit, booking);
  if (!columns) return { error: problem };

  // Checked and saved in one step, so two people pressing at once can't both win
  const { data: saved, error } = await supabase
    .from("dinners")
    .update({ ...columns, status: "confirmed", reserved_by: userId })
    .eq("id", dinnerId)
    .in("status", NO_TABLE_YET)
    .eq("planning_stage", "winner")
    .eq("winning_restaurant_place_id", placeId)
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (saved.length === 0) {
    const latest = await visitUnbooked(dinnerId);
    return { error: "error" in latest ? latest.error : "The place changed while you were booking. Take another look." };
  }

  // Whoever books is coming, unless they've said otherwise
  const { error: answerError } = await supabase
    .from("rsvps")
    .upsert({ dinner_id: dinnerId, user_id: userId, status: "going" }, { onConflict: "dinner_id,user_id", ignoreDuplicates: true });
  if (answerError) console.error("Couldn't mark the booker as coming:", answerError.message);

  runInBackground(emailBooked(dinnerId));
  return {};
}

/** Fixes a booking. Only for hosts, and whoever booked. */
export async function changeBooking(booking: Booking): Promise<Result> {
  const { dinnerId, placeId } = booking;
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner, isHost } = visit;
  if (!dinner.club_id || dinner.status !== "confirmed") return { error: "There's no booking to change." };
  if (!isHost && dinner.reserved_by !== userId) return { error: "Only a host or whoever booked can change the booking." };
  const { columns, error: problem } = bookingColumns(visit, booking);
  if (!columns) return { error: problem };

  const before = await dinnerBefore(dinnerId);
  const { data: saved, error } = await supabase
    .from("dinners").update(columns).eq("id", dinnerId).eq("status", "confirmed").eq("winning_restaurant_place_id", placeId).select("id");
  if (error) return { error: NOT_SAVED };
  if (saved.length === 0) return { error: "Someone just changed this dinner. Take another look." };

  // Sends nothing if only the seats or the confirmation number changed
  runInBackground(emailChanged(dinnerId, before, userId));
  return {};
}
