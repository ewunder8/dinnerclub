"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dinnerBefore, emailBooked, emailCancelled, emailChanged, emailRatingPrompt } from "@/lib/dinner-emails";
import { planChange, type DinnerChange } from "@/lib/dinner-changes";
import { SIGNED_OUT, visitDinner } from "@/lib/dinner-host";
import { daysUntilDinner } from "@/lib/dinner-stage";
import { FOOD_EMOJIS } from "@/lib/emojis";
import { cleanRating, type RatingAnswers } from "@/lib/ratings";
import { runInBackground } from "@/lib/background";

type Result = { error?: string };

const NOT_SAVED = "That wasn't saved. Try again.";
const ACTIVE = ["polling", "seeking_reservation", "waitlisted", "confirmed"] as const;
const isActive = (status: string) => (ACTIVE as readonly string[]).includes(status);
const MAX_GUESTS = 10;
const RATING_DAYS = 7;

/** Your own answer. Leave `plus_ones` out to keep the guests you said before. */
export async function rsvpDinner({ dinnerId, status, plus_ones }: {
  dinnerId: string; status: "going" | "not_going"; plus_ones?: number;
}): Promise<Result> {
  if (status !== "going" && status !== "not_going") return { error: NOT_SAVED };
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner } = visit;
  if (!isActive(dinner.status)) return { error: "This dinner is over, so answers can't change." };

  const most = dinner.plus_ones_enabled ? dinner.plus_ones_max ?? MAX_GUESTS : 0;
  const guests = status === "not_going" ? 0 : plus_ones === undefined ? undefined : Math.min(most, Math.max(0, Math.trunc(plus_ones) || 0));
  const { error } = await supabase
    .from("rsvps")
    .upsert({ dinner_id: dinnerId, user_id: userId, status, ...(guests !== undefined ? { plus_ones: guests } : {}) }, { onConflict: "dinner_id,user_id" });
  return error ? { error: NOT_SAVED } : {};
}

/** Takes someone's answer off the list. They can answer again. */
export async function removeRsvp({ dinnerId, targetUserId }: { dinnerId: string; targetUserId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  if (!visit.isHost) return { error: "Only the dinner's hosts can take someone off." };

  // The access rules don't let anyone delete an answer, so the host check above is what allows it
  const { error } = await createAdminClient().from("rsvps").delete().eq("dinner_id", dinnerId).eq("user_id", targetUserId);
  return error ? { error: NOT_SAVED } : {};
}

/** A dinner's name, a one-off's emoji, and whether people can bring guests. Leaves out whatever isn't passed. */
export async function saveDinnerExtras({ dinnerId, title, emoji, plusOnes, plusOnesMax }: {
  dinnerId: string; title?: string; emoji?: string; plusOnes?: boolean;
  /** null for no limit */
  plusOnesMax?: number | null;
}): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  if (!visit.isHost) return { error: "Only the dinner's hosts can change this." };

  const name = title?.trim().slice(0, 60);
  const { error } = await visit.supabase
    .from("dinners")
    .update({
      ...(name ? { title: name } : {}),
      ...(emoji && FOOD_EMOJIS.includes(emoji) ? { emoji } : {}),
      ...(typeof plusOnes === "boolean" ? { plus_ones_enabled: plusOnes } : {}),
      ...(plusOnesMax !== undefined ? { plus_ones_max: plusOnesMax && Math.min(MAX_GUESTS, Math.max(1, Math.trunc(plusOnesMax))) } : {}),
    })
    .eq("id", dinnerId);
  return error ? { error: NOT_SAVED } : {};
}

/** Moves a dinner to another night, time or place, and emails whoever that affects. */
export async function changeDinner({ dinnerId, ...change }: { dinnerId: string } & DinnerChange): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner, isHost } = visit;
  if (!isHost) return { error: "Only the dinner's hosts can change this." };

  const plan = planChange({
    clubId: dinner.club_id, status: dinner.status, stage: dinner.planning_stage, targetDate: dinner.target_date,
    reservationAt: dinner.reservation_datetime, timezone: dinner.timezone, placeId: dinner.winning_restaurant_place_id,
  }, change, new Date());
  if ("error" in plan) return plan;
  if (!plan.update) return {};

  const movesPlace = !!plan.update.winning_restaurant_place_id;
  // A wait at the old place is over
  const status = movesPlace && dinner.status === "waitlisted" ? { status: "seeking_reservation" as const } : {};
  const before = await dinnerBefore(dinnerId);
  const { data: saved, error } = await supabase
    .from("dinners").update({ ...plan.update, ...status }).eq("id", dinnerId).eq("status", dinner.status).select("id");
  if (error) return { error: NOT_SAVED };
  if (saved.length === 0) return { error: "Someone just changed this dinner. Refresh and take another look." };

  if (movesPlace) {
    const { error: waitError } = await createAdminClient()
      .from("reservation_attempts").update({ status: "abandoned" }).eq("dinner_id", dinnerId).eq("status", "waitlisted");
    if (waitError) console.error("Couldn't end a wait:", waitError.message);
  }

  runInBackground(emailChanged(dinnerId, before, userId));
  return {};
}

/** "We had this dinner": opens ratings for a week and tells everyone who was there. */
export async function markCompleted({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, dinner, isHost } = visit;
  if (!isHost) return { error: "Only the dinner's hosts can finish it." };
  if (!dinner.winning_restaurant_place_id) return { error: "Say where you went first, so people can rate it." };
  const now = new Date();
  const days = daysUntilDinner({
    clubId: dinner.club_id, status: dinner.status, targetDate: dinner.target_date, reservationAt: dinner.reservation_datetime, timezone: dinner.timezone,
  }, now);
  if (days !== null && days > 0) return { error: "This dinner hasn't happened yet." };

  // Only once, so two hosts don't both email everyone
  const { data: finished, error } = await supabase
    .from("dinners")
    .update({ status: "completed", ratings_open_until: new Date(now.getTime() + RATING_DAYS * 86_400_000).toISOString() })
    .eq("id", dinnerId)
    .in("status", ACTIVE)
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (finished.length > 0) runInBackground(emailRatingPrompt(dinnerId));
  return {};
}

/** For the club's owners, and whoever made the dinner. */
export async function cancelDinner({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner } = visit;

  if (dinner.created_by !== userId) {
    const { data: membership } = dinner.club_id
      ? await supabase.from("club_members").select("role").eq("club_id", dinner.club_id).eq("user_id", userId).maybeSingle()
      : { data: null };
    if (membership?.role !== "owner") return { error: "Only whoever made the dinner, or a club owner, can cancel it." };
  }

  const { data: cancelled, error } = await supabase
    .from("dinners").update({ status: "cancelled" }).eq("id", dinnerId).in("status", ACTIVE).select("id");
  if (error) return { error: NOT_SAVED };
  if (cancelled.length === 0) return { error: "This dinner is already over." };
  runInBackground(emailCancelled(dinnerId, userId));
  return {};
}

/** One rating each, which can change until ratings close. */
export async function saveRating({ dinnerId, answers }: { dinnerId: string; answers: RatingAnswers }): Promise<Result> {
  const rating = cleanRating(answers);
  if (!rating) return { error: "Tap a star first." };
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, userId, dinner } = visit;
  if (dinner.status !== "completed" || !dinner.winning_restaurant_place_id) return { error: "This dinner can't be rated yet." };
  if (!dinner.ratings_open_until || new Date(dinner.ratings_open_until) <= new Date()) return { error: "Ratings for this dinner have closed." };

  const { error } = await supabase
    .from("dinner_ratings")
    .upsert({ dinner_id: dinnerId, user_id: userId, place_id: dinner.winning_restaurant_place_id, ...rating }, { onConflict: "dinner_id,user_id" });
  return error ? { error: NOT_SAVED } : {};
}

/** Only whoever made the dinner picks its cohosts. */
async function visitAsCreator(dinnerId: string) {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  return visit.dinner.created_by === visit.userId ? visit : { error: "Only whoever made the dinner can choose its cohosts." };
}

export async function addCohost({ dinnerId, userId }: { dinnerId: string; userId: string }): Promise<Result> {
  const visit = await visitAsCreator(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, dinner } = visit;
  const { data: member } = dinner.club_id
    ? await supabase.from("club_members").select("id").eq("club_id", dinner.club_id).eq("user_id", userId).maybeSingle()
    : { data: null };
  if (!member) return { error: "They need to be in the club first." };
  const { error } = await supabase.from("dinner_cohosts").insert({ dinner_id: dinnerId, user_id: userId, added_by: visit.userId });
  return error ? { error: NOT_SAVED } : {};
}

export async function removeCohost({ dinnerId, userId }: { dinnerId: string; userId: string }): Promise<Result> {
  const visit = await visitAsCreator(dinnerId);
  if ("error" in visit) return visit;
  const { error } = await visit.supabase.from("dinner_cohosts").delete().eq("dinner_id", dinnerId).eq("user_id", userId);
  return error ? { error: NOT_SAVED } : {};
}

/** Closes a one-off's guest list: nobody new can join from the link. Emails everyone who's coming. */
export async function closeGuestList({ dinnerId }: { dinnerId: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const { supabase, dinner, isHost } = visit;
  if (!isHost) return { error: "Only the host can close the guest list." };
  if (dinner.club_id) return { error: "Only one-off dinners have a guest list to close." };
  const { data: closed, error } = await supabase
    .from("dinners")
    .update({ status: "confirmed", reservation_datetime: dinner.target_date })
    .eq("id", dinnerId)
    .eq("status", "polling")
    .select("id");
  if (error) return { error: NOT_SAVED };
  if (closed.length > 0) runInBackground(emailBooked(dinnerId));
  return {};
}

export async function addDinnerComment({ dinnerId, body }: { dinnerId: string; body: string }): Promise<Result> {
  const visit = await visitDinner(dinnerId);
  if ("error" in visit) return visit;
  const note = body.trim().slice(0, 100);
  if (!note) return { error: "Write something first." };
  const { error } = await visit.supabase.from("dinner_comments").insert({ dinner_id: dinnerId, user_id: visit.userId, body: note });
  return error ? { error: NOT_SAVED } : {};
}

/** Your own only. Uses the admin client, because the access rules quietly keep the notes on a one-off. */
export async function deleteDinnerComment({ commentId }: { commentId: string }): Promise<Result> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };
  const { data: gone, error } = await createAdminClient().from("dinner_comments").delete().eq("id", commentId).eq("user_id", user.id).select("id");
  return error || gone.length === 0 ? { error: NOT_SAVED } : {};
}
