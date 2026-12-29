"use server";

import { createClient } from "@/lib/supabase/server";
import { emailSeatAnswer, emailSeatsOffered, emailSeatWanted } from "@/lib/seat-emails";
import { runInBackground } from "@/lib/background";
import { validTimeZone } from "@/lib/timezone";

export async function postOpenSeat({
  clubId,
  restaurantName,
  reservationDatetime,
  timezone,
  seatsAvailable,
  note,
}: {
  clubId: string;
  restaurantName: string;
  reservationDatetime: string;
  timezone: string | null;
  seatsAvailable: number;
  note: string | null;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { data: seat, error: insertError } = await supabase.from("open_seats").insert({
    club_id: clubId,
    created_by: user.id,
    restaurant_name: restaurantName,
    reservation_datetime: reservationDatetime,
    timezone: validTimeZone(timezone),
    seats_available: seatsAvailable,
    note,
  }).select("id").single();

  if (insertError || !seat) return { error: "Failed to post. Try again." };

  // Send notifications to club members (fire-and-forget)
  runInBackground(emailSeatsOffered(seat.id));

  return {};
}

export async function requestSeat({
  seatId,
}: {
  seatId: string;
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  const { error: insertError } = await supabase
    .from("open_seat_requests")
    .insert({ open_seat_id: seatId, user_id: user.id });

  if (insertError) return { error: "Couldn't send request." };

  // Notify seat poster (fire-and-forget)
  runInBackground(emailSeatWanted(seatId, user.id));

  return {};
}

export async function respondToSeatRequest({
  requestId,
  newStatus,
}: {
  requestId: string;
  newStatus: "confirmed" | "declined";
}): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated." };

  // Only the seat poster may respond to requests
  const { data: request } = await supabase
    .from("open_seat_requests")
    .select("open_seat_id, open_seats ( created_by )")
    .eq("id", requestId)
    .single();
  if (!request) return { error: "Request not found." };
  const seatOwner = (request.open_seats as unknown as { created_by: string })?.created_by;
  if (seatOwner !== user.id) return { error: "Only the seat poster can respond to requests." };

  const { error: updateError } = await supabase
    .from("open_seat_requests")
    .update({ status: newStatus })
    .eq("id", requestId);

  if (updateError) return { error: "Failed to update request." };

  // When confirming, close the listing so it no longer appears as open
  if (newStatus === "confirmed") {
    await supabase.from("open_seats").update({ status: "closed" }).eq("id", request.open_seat_id);
  }

  // Notify requester (fire-and-forget)
  runInBackground(emailSeatAnswer(requestId));

  return {};
}
