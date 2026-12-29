"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { dateOnlyToTimestamp, validTimeZone } from "@/lib/timezone";
import { emailBooked, emailCancelled, emailRatingPrompt } from "@/lib/dinner-emails";
import { runInBackground } from "@/lib/background";
import type { Dinner } from "@/lib/supabase/database.types";

type Platform = NonNullable<Dinner["reservation_platform"]>;

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export async function updateDinnerDetails({
  dinnerId,
  title,
  cuisine,
  price,
  vibe,
  neighborhood,
  targetDate,
  timezone,
  pollClosesAt,
  emoji,
  winningRestaurantPlaceId,
  plusOnesEnabled,
  plusOnesMax,
}: {
  dinnerId: string;
  title?: string | null;
  cuisine: string | null;
  price: number | null;
  vibe: string | null;
  neighborhood: string | null;
  /** "YYYY-MM-DD" for club dinners; an ISO moment for one-offs. */
  targetDate: string | null;
  /** The zone a one-off's time was entered in. */
  timezone?: string | null;
  pollClosesAt: string | null;
  emoji?: string | null;
  winningRestaurantPlaceId?: string | null;
  plusOnesEnabled?: boolean;
  plusOnesMax?: number | null;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };
  if (dinner.created_by !== user.id && !(await getIsCohost(dinnerId, user.id, supabase))) {
    return { error: "Only the dinner host can edit details." };
  }

  // Club dinners aim for a day; one-offs have an exact time
  const isDateOnly = !!targetDate && DATE_ONLY.test(targetDate);
  const targetTimestamp = !targetDate
    ? null
    : new Date(isDateOnly ? dateOnlyToTimestamp(targetDate) : targetDate).toISOString();

  const { error } = await supabase
    .from("dinners")
    .update({
      ...(title !== undefined ? { title: title || null } : {}),
      theme_cuisine: cuisine || null,
      theme_price: price,
      theme_vibe: vibe || null,
      theme_neighborhood: neighborhood || null,
      target_date: targetTimestamp,
      ...(validTimeZone(timezone) ? { timezone } : {}),
      poll_closes_at: pollClosesAt ? new Date(pollClosesAt).toISOString() : null,
      ...(emoji !== undefined ? { emoji: emoji || null } : {}),
      ...(winningRestaurantPlaceId !== undefined ? { winning_restaurant_place_id: winningRestaurantPlaceId } : {}),
      ...(plusOnesEnabled !== undefined ? { plus_ones_enabled: plusOnesEnabled } : {}),
      ...(plusOnesMax !== undefined ? { plus_ones_max: plusOnesMax } : {}),
    })
    .eq("id", dinnerId);

  if (error) return { error: "Failed to update dinner." };
  return {};
}

/** The small choices offered once a club dinner is sent. Leaves out whatever isn't passed. */
export async function saveDinnerExtras({ dinnerId, title, plusOnes }: {
  dinnerId: string; title?: string; plusOnes?: boolean;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out. Refresh this page to log in again." };

  const { data: dinner } = await supabase.from("dinners").select("created_by, club_id").eq("id", dinnerId).maybeSingle();
  if (!dinner?.club_id) return { error: "Dinner not found." };
  if (dinner.created_by !== user.id && !(await getIsCohost(dinnerId, user.id, supabase))) {
    return { error: "Only the dinner's hosts can change this." };
  }

  const name = title?.trim().slice(0, 60);
  const { error } = await supabase
    .from("dinners")
    .update({ ...(name ? { title: name } : {}), ...(typeof plusOnes === "boolean" ? { plus_ones_enabled: plusOnes } : {}) })
    .eq("id", dinnerId);
  return error ? { error: "That wasn't saved. Try again." } : {};
}

export async function lockRsvps({ dinnerId }: { dinnerId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by, club_id, status, target_date, timezone, title, winning_restaurant_place_id")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };
  if (dinner.created_by !== user.id) return { error: "Only the dinner creator can lock RSVPs." };
  if (dinner.club_id !== null) return { error: "This action is only for one-off dinners." };
  if (dinner.status === "confirmed") return { error: "RSVPs are already locked." };

  const { error } = await supabase
    .from("dinners")
    .update({
      status: "confirmed",
      reservation_datetime: dinner.target_date ?? null,
    })
    .eq("id", dinnerId);

  if (error) return { error: "Failed to lock RSVPs." };

  runInBackground(emailBooked(dinnerId));
  return {};
}

export async function cancelOneOffDinner({ dinnerId }: { dinnerId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by, club_id, title")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };
  if (dinner.created_by !== user.id) return { error: "Only the dinner creator can cancel." };
  if (dinner.club_id !== null) return { error: "This action is only for one-off dinners." };

  const { error } = await supabase
    .from("dinners")
    .update({ status: "cancelled" })
    .eq("id", dinnerId);

  if (error) return { error: "Failed to cancel dinner." };
  runInBackground(emailCancelled(dinnerId, user.id));
  return {};
}

export async function markOneOffCompleted({ dinnerId }: { dinnerId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by, club_id, title, winning_restaurant_place_id, reservation_datetime, target_date, timezone")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };
  if (dinner.created_by !== user.id) return { error: "Only the dinner creator can mark as completed." };
  if (dinner.club_id !== null) return { error: "This action is only for one-off dinners." };

  const ratingsOpenUntil = new Date();
  ratingsOpenUntil.setDate(ratingsOpenUntil.getDate() + 7);

  const { error } = await supabase
    .from("dinners")
    .update({ status: "completed", ratings_open_until: ratingsOpenUntil.toISOString() })
    .eq("id", dinnerId);

  if (error) return { error: "Failed to mark dinner as completed." };

  runInBackground(emailRatingPrompt(dinnerId));
  return {};
}

export async function addDinnerComment({ dinnerId, body }: { dinnerId: string; body: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  // Admin client: RLS hides one-off dinners from their guests, so access is checked here.
  // Same rule as the page: members for club dinners; creator, cohosts and guests for one-offs.
  const admin = createAdminClient();
  const { data: dinner } = await admin
    .from("dinners")
    .select("created_by, club_id")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };

  let hasAccess: boolean;
  if (dinner.club_id) {
    const { data: membership } = await supabase
      .from("club_members")
      .select("id")
      .eq("club_id", dinner.club_id)
      .eq("user_id", user.id)
      .maybeSingle();
    hasAccess = !!membership;
  } else {
    hasAccess = dinner.created_by === user.id || (await getIsCohost(dinnerId, user.id, supabase));
    if (!hasAccess) {
      const { data: rsvp } = await admin
        .from("rsvps")
        .select("id")
        .eq("dinner_id", dinnerId)
        .eq("user_id", user.id)
        .maybeSingle();
      hasAccess = !!rsvp;
    }
  }

  if (!hasAccess) return { error: "You don't have access to this dinner." };

  const { error } = await admin
    .from("dinner_comments")
    .insert({ dinner_id: dinnerId, user_id: user.id, body: body.trim().slice(0, 100) });

  if (error) return { error: "Failed to post comment." };

  if (dinner.club_id) {
    revalidatePath(`/clubs/${dinner.club_id}/dinners/${dinnerId}`);
  } else {
    revalidatePath(`/dinners/${dinnerId}`);
  }
  return {};
}

export async function deleteDinnerComment({ commentId }: { commentId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: comment } = await supabase
    .from("dinner_comments")
    .select("dinner_id, dinners ( club_id )")
    .eq("id", commentId)
    .eq("user_id", user.id)
    .single();

  const admin = createAdminClient();
  const { error } = await admin
    .from("dinner_comments")
    .delete()
    .eq("id", commentId)
    .eq("user_id", user.id);

  if (error) return { error: "Failed to delete comment." };

  if (comment) {
    const clubId = (comment.dinners as any)?.club_id;
    if (clubId) {
      revalidatePath(`/clubs/${clubId}/dinners/${comment.dinner_id}`);
    } else {
      revalidatePath(`/dinners/${comment.dinner_id}`);
    }
  }
  return {};
}

export async function confirmReservation({
  dinnerId,
  reservationDatetime,
  timezone,
  partySize,
  platform,
  confirmationNumber,
  winningPlaceId,
}: {
  dinnerId: string;
  reservationDatetime: string;
  timezone: string | null;
  partySize: number;
  platform: Platform | null;
  confirmationNumber: string | null;
  winningPlaceId: string | null;
}) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated.");

  const { data: dinner } = await supabase
    .from("dinners")
    .select("club_id, status")
    .eq("id", dinnerId)
    .single();
  if (!dinner?.club_id) throw new Error("Dinner not found.");
  if (dinner.status === "cancelled" || dinner.status === "completed") {
    throw new Error(`This dinner is already ${dinner.status}.`);
  }

  // Any club member can report the booking they made
  const { data: membership } = await supabase
    .from("club_members")
    .select("id")
    .eq("club_id", dinner.club_id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) throw new Error("Only club members can confirm a reservation.");

  const { error: updateError } = await supabase
    .from("dinners")
    .update({
      status: "confirmed",
      reservation_datetime: new Date(reservationDatetime).toISOString(),
      timezone: validTimeZone(timezone),
      party_size: partySize,
      reservation_platform: platform,
      confirmation_number: confirmationNumber || null,
      reserved_by: user.id,
      ...(winningPlaceId ? { winning_restaurant_place_id: winningPlaceId } : {}),
    })
    .eq("id", dinnerId);

  if (updateError) throw new Error(updateError.message);

  // Fire emails in the background — don't block the response
  runInBackground(emailBooked(dinnerId));
}

export async function markCompleted({ dinnerId }: { dinnerId: string }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated.");

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by, club_id")
    .eq("id", dinnerId)
    .single();
  if (!dinner?.club_id) throw new Error("Dinner not found.");
  if (dinner.created_by !== user.id && !(await getIsCohost(dinnerId, user.id, supabase))) {
    throw new Error("Only the dinner host can mark this dinner completed.");
  }

  const ratingsOpenUntil = new Date();
  ratingsOpenUntil.setDate(ratingsOpenUntil.getDate() + 7);

  const { error: updateError } = await supabase
    .from("dinners")
    .update({ status: "completed", ratings_open_until: ratingsOpenUntil.toISOString() })
    .eq("id", dinnerId);

  if (updateError) throw new Error(updateError.message);

  // TODO: cron — ideally fire rating prompt email 2 hours after dinner, not at mark-completed time
  runInBackground(emailRatingPrompt(dinnerId));
}

async function getIsCohost(dinnerId: string, userId: string, supabase: Awaited<ReturnType<typeof createClient>>): Promise<boolean> {
  const { data } = await supabase.from("dinner_cohosts").select("id").eq("dinner_id", dinnerId).eq("user_id", userId).maybeSingle();
  return !!data;
}

export async function addCohost({ dinnerId, userId }: { dinnerId: string; userId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase.from("dinners").select("created_by").eq("id", dinnerId).single();
  if (!dinner || dinner.created_by !== user.id) return { error: "Only the dinner creator can add cohosts." };

  const { error } = await supabase.from("dinner_cohosts").insert({ dinner_id: dinnerId, user_id: userId, added_by: user.id });
  if (error) return { error: "Failed to add cohost." };
  return {};
}

export async function removeCohost({ dinnerId, userId }: { dinnerId: string; userId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase.from("dinners").select("created_by").eq("id", dinnerId).single();
  if (!dinner || dinner.created_by !== user.id) return { error: "Only the dinner creator can remove cohosts." };

  const { error } = await supabase.from("dinner_cohosts").delete().eq("dinner_id", dinnerId).eq("user_id", userId);
  if (error) return { error: "Failed to remove cohost." };
  return {};
}

export async function setWaitlisted({ dinnerId }: { dinnerId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("status")
    .eq("id", dinnerId)
    .single();
  if (dinner?.status !== "seeking_reservation" && dinner?.status !== "waitlisted") {
    return { error: "Dinner is not seeking a reservation." };
  }

  const [{ error: dinnerErr }, { error: attemptErr }] = await Promise.all([
    supabase.from("dinners").update({ status: "waitlisted" }).eq("id", dinnerId),
    supabase.from("reservation_attempts")
      .update({ status: "waitlisted" })
      .eq("dinner_id", dinnerId)
      .eq("user_id", user.id),
  ]);

  if (dinnerErr || attemptErr) return { error: "Failed to update waitlist status." };
  return {};
}

export async function giveUpWaitlist({ dinnerId }: { dinnerId: string }): Promise<{ error?: string; revertedToVoting?: boolean }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: myAttempt } = await supabase
    .from("reservation_attempts")
    .select("status")
    .eq("dinner_id", dinnerId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (myAttempt?.status !== "waitlisted") return { error: "You are not on the waitlist." };

  const { error: attemptErr } = await supabase
    .from("reservation_attempts")
    .update({ status: "abandoned" })
    .eq("dinner_id", dinnerId)
    .eq("user_id", user.id);
  if (attemptErr) return { error: "Failed to give up waitlist." };

  // Only revert dinner status if no one else is still waitlisted
  const { data: remaining } = await supabase
    .from("reservation_attempts")
    .select("id")
    .eq("dinner_id", dinnerId)
    .eq("status", "waitlisted");

  if (!remaining || remaining.length === 0) {
    // No one left on the waitlist — go back to restaurant voting so the group can pick somewhere else
    await supabase.from("dinners").update({
      status: "seeking_reservation",
      planning_stage: "restaurant_voting",
      voting_open: true,
      winning_restaurant_place_id: null,
    }).eq("id", dinnerId);
    return { revertedToVoting: true };
  }

  return {};
}

export async function removeRsvp({ dinnerId, targetUserId }: { dinnerId: string; targetUserId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("created_by")
    .eq("id", dinnerId)
    .single();
  if (!dinner) return { error: "Dinner not found." };

  const isCreator = dinner.created_by === user.id;
  const isCohost = await getIsCohost(dinnerId, user.id, supabase);
  if (!isCreator && !isCohost) return { error: "Only the dinner host can remove RSVPs." };

  // RLS has no delete rule for RSVPs, so the host check above is what authorizes this
  const { error } = await createAdminClient()
    .from("rsvps")
    .delete()
    .eq("dinner_id", dinnerId)
    .eq("user_id", targetUserId);
  if (error) return { error: "Failed to remove RSVP." };
  return {};
}

export async function rsvpDinner({
  dinnerId,
  status,
  plus_ones,
}: {
  dinnerId: string;
  status: "going" | "not_going";
  plus_ones?: number;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { error } = await supabase
    .from("rsvps")
    .upsert(
      {
        dinner_id: dinnerId,
        user_id: user.id,
        status,
        ...(plus_ones !== undefined ? { plus_ones } : {}),
      },
      { onConflict: "dinner_id,user_id" }
    );
  if (error) return { error: "Failed to save RSVP." };
  return {};
}

// ─── Cancel dinner ────────────────────────────────────────────

export async function cancelDinner({ dinnerId }: { dinnerId: string }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: dinner } = await supabase
    .from("dinners")
    .select("club_id, created_by, title, theme_cuisine, theme_neighborhood, theme_vibe")
    .eq("id", dinnerId)
    .single();

  if (!dinner?.club_id) return { error: "Dinner not found." };

  // Club owners and the dinner creator can cancel
  if (dinner.created_by !== user.id) {
    const { data: membership } = await supabase
      .from("club_members")
      .select("role")
      .eq("club_id", dinner.club_id)
      .eq("user_id", user.id)
      .maybeSingle();
    if (membership?.role !== "owner") {
      return { error: "Only club owners or the dinner creator can cancel a dinner." };
    }
  }

  const { error: updateError } = await supabase
    .from("dinners")
    .update({ status: "cancelled" })
    .eq("id", dinnerId);

  if (updateError) return { error: updateError.message };

  runInBackground(emailCancelled(dinnerId, user.id));
  return {};
}
