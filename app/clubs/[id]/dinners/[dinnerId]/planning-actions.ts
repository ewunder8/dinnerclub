"use server";

// Everything between sending a club dinner and picking its place.
import { runInBackground } from "@/lib/background";
import { visitDinner } from "@/lib/dinner-host";
import { loadNightPoll, saveNightAnswers } from "@/lib/dinner-nights";
import { sendDateLocked, sendRestaurantPicked } from "@/lib/email";
import { todayIn, type NightAnswers } from "@/lib/nights";
import { canSuggest } from "@/lib/poll";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { dateOnlyToTimestamp, formatTargetDay } from "@/lib/timezone";
import { generateUnsubscribeUrl } from "@/lib/unsubscribe";

type Result = { error?: string };

const NOT_SAVED = "That wasn't saved. Try again.";
const NOTE_LENGTH = 80;
/** A dinner that went back to voting because the restaurant was full keeps "seeking_reservation" */
const UNFINISHED = ["polling", "seeking_reservation", "waitlisted"] as const;
const isUnfinished = (status: string) => (UNFINISHED as readonly string[]).includes(status);

/** Your answers, by night: { "2027-01-08": "yes" }. Nights left out stay as they were. */
export async function answerNights({ dinnerId, answers }: { dinnerId: string; answers: NightAnswers }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner } = visit;
  if (!isUnfinished(dinner.status) || dinner.planning_stage !== "date_voting") return { error: "The night is already picked." };

  const poll = await loadNightPoll(supabase, dinnerId);
  if (!poll) return { error: NOT_SAVED };
  const { error } = await saveNightAnswers(supabase, { poll, userId, answers });
  if (error) console.error("Couldn't save night answers:", error);
  return error ? { error: NOT_SAVED } : {};
}

/** Picks the night and opens the vote on where to eat. */
export async function lockDate({ dinnerId, date }: { dinnerId: string; date: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, dinner, isHost } = visit;
  if (!isHost || !dinner.club_id) return { error: "Only the dinner's hosts can pick the night." };

  const poll = await loadNightPoll(supabase, dinnerId);
  if (!poll?.nights.some((night) => night.date === date)) return { error: "That night isn't one of the choices." };
  if (date < todayIn(dinner.timezone)) return { error: "That night has gone by. Pick another." };

  // Only while the nights are still open, so two hosts can't both pick
  const { data: locked, error } = await supabase
    .from("dinners")
    .update({ target_date: dateOnlyToTimestamp(date), planning_stage: "restaurant_voting", voting_open: true })
    .eq("id", dinnerId)
    .in("status", UNFINISHED)
    .eq("planning_stage", "date_voting")
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (locked.length === 0) return { error: "Another host already picked the night." };

  // The access rules only let the person who made the poll close it, and a cohost may be the one locking
  const { error: closeError } = await createAdminClient().from("availability_polls").update({ status: "closed" }).eq("id", poll.id);
  if (closeError) console.error("Couldn't close a night poll:", closeError.message);

  runInBackground(sendDateLockedEmails({ dinnerId, clubId: dinner.club_id, date }));
  return {};
}

/** Adds a place to the list. Save it with saveRestaurant() first. */
export async function suggestPlace({ dinnerId, placeId, note }: { dinnerId: string; placeId: string; note: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner, isHost } = visit;
  if (!isUnfinished(dinner.status) || dinner.planning_stage === "winner") return { error: "The place is already picked." };

  const { data: options, error: listError } = await supabase
    .from("poll_options").select("place_id").eq("dinner_id", dinnerId).is("removed_at", null);
  if (listError) return { error: NOT_SAVED };
  if (options.some((option) => option.place_id === placeId)) return { error: "That place is already on the list." };
  // Voting and suggesting go on side by side until a place is picked
  if (!canSuggest({ ...dinner, voting_open: false }, isHost, options.length)) return { error: "This dinner isn't taking more places." };

  const { error } = await supabase
    .from("poll_options")
    .insert({ dinner_id: dinnerId, place_id: placeId, suggested_by: userId, note: note.trim().slice(0, NOTE_LENGTH) || null });
  return error ? { error: NOT_SAVED } : {};
}

/** Takes a place off the list, while nobody has voted for it. */
export async function removeSuggestion({ dinnerId, optionId }: { dinnerId: string; optionId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner, isHost } = visit;
  if (dinner.winning_restaurant_place_id) return { error: "The place is already picked." };

  const [{ data: option }, { data: votes }] = await Promise.all([
    supabase.from("poll_options").select("suggested_by").eq("id", optionId).eq("dinner_id", dinnerId).maybeSingle(),
    supabase.from("votes").select("id").eq("option_id", optionId),
  ]);
  if (!option || !votes) return { error: NOT_SAVED };
  if (!isHost && option.suggested_by !== userId) return { error: "Only a host or whoever suggested it can remove it." };
  if (votes.length > 0) return { error: "Someone has voted for it, so it stays on the list." };

  const { error } = await supabase
    .from("poll_options")
    .update({ removed_by: userId, removed_at: new Date().toISOString() })
    .eq("id", optionId);
  return error ? { error: NOT_SAVED } : {};
}

/** Picks where to eat. */
export async function lockRestaurant({ dinnerId, placeId }: { dinnerId: string; placeId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, dinner, isHost } = visit;
  if (!isHost || !dinner.club_id) return { error: "Only the dinner's hosts can pick the place." };

  const { data: options } = await supabase
    .from("poll_options").select("id").eq("dinner_id", dinnerId).eq("place_id", placeId).is("removed_at", null);
  if (!options?.length) return { error: "That place isn't on the list anymore." };

  const { data: locked, error } = await supabase
    .from("dinners")
    .update({ winning_restaurant_place_id: placeId, planning_stage: "winner", voting_open: false, status: "seeking_reservation" })
    .eq("id", dinnerId)
    .in("status", UNFINISHED)
    .eq("planning_stage", "restaurant_voting")
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (locked.length === 0) return { error: "Another host already picked the place." };

  runInBackground(sendRestaurantPickedEmails({ dinnerId, clubId: dinner.club_id, placeId }));
  return {};
}

async function sendDateLockedEmails({ dinnerId, clubId, date }: { dinnerId: string; clubId: string; date: string }) {
  const supabase = await createClient();

  const [{ data: dinner }, { data: club }, { data: members }] = await Promise.all([
    supabase.from("dinners").select("title").eq("id", dinnerId).single(),
    supabase.from("clubs").select("name").eq("id", clubId).single(),
    createAdminClient().from("club_members").select("users ( id, email, email_notifications )").eq("club_id", clubId),
  ]);

  if (!dinner || !club || !members) return;

  const dinnerUrl = `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${clubId}/dinners/${dinnerId}`;
  const dinnerName = dinner.title ?? "Dinner";
  const lockedDate = formatTargetDay(date, { weekday: "long", month: "long", day: "numeric" });

  type MemberRow = { users: { id: string; email: string; email_notifications: Record<string, boolean> | null } };
  const eligibleMembers = (members as MemberRow[])
    .filter((m) => m.users?.email_notifications?.voting_open !== false);

  await Promise.allSettled(
    eligibleMembers.map((m) =>
      sendDateLocked({
        to: m.users.email,
        clubName: club.name,
        dinnerName,
        lockedDate,
        dinnerUrl,
        unsubscribeUrl: generateUnsubscribeUrl(m.users.id, "voting_open"),
      })
    )
  );
}

async function sendRestaurantPickedEmails({ dinnerId, clubId, placeId }: { dinnerId: string; clubId: string; placeId: string }) {
  const supabase = await createClient();

  const [{ data: dinner }, { data: club }, { data: members }, { data: restaurant }] = await Promise.all([
    supabase.from("dinners").select("title, target_date").eq("id", dinnerId).single(),
    supabase.from("clubs").select("name").eq("id", clubId).single(),
    createAdminClient().from("club_members").select("users ( id, email, email_notifications )").eq("club_id", clubId),
    supabase.from("restaurant_cache").select("name").eq("place_id", placeId).single(),
  ]);

  if (!dinner || !club || !members || !restaurant) return;

  const dinnerUrl = `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${clubId}/dinners/${dinnerId}`;
  const dinnerName = dinner.title ?? "Dinner";
  const lockedDate = dinner.target_date
    ? formatTargetDay(dinner.target_date, { weekday: "long", month: "long", day: "numeric" })
    : "TBD";

  type MemberRow = { users: { id: string; email: string; email_notifications: Record<string, boolean> | null } };
  const eligibleMembers = (members as MemberRow[])
    .filter((m) => m.users?.email_notifications?.restaurant_picked !== false);

  await Promise.allSettled(
    eligibleMembers.map((m) =>
      sendRestaurantPicked({
        to: m.users.email,
        clubName: club.name,
        dinnerName,
        restaurantName: restaurant.name,
        lockedDate,
        dinnerUrl,
        unsubscribeUrl: generateUnsubscribeUrl(m.users.id, "restaurant_picked"),
      })
    )
  );
}
