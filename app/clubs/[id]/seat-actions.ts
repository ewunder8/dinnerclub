"use server";

import { runInBackground } from "@/lib/background";
import { NOT_SAVED, visitClub } from "@/lib/club-visit";
import { bookedTime } from "@/lib/dinner-changes";
import { SIGNED_OUT } from "@/lib/dinner-host";
import { emailSeatAnswer, emailSeatsOffered, emailSeatWanted } from "@/lib/seat-emails";
import { SEAT_NAME_LENGTH, SEAT_NOTE_LENGTH, offerProblem, seatsLeft } from "@/lib/seats";
import { createClient } from "@/lib/supabase/server";
import { validTimeZone } from "@/lib/timezone";

type Result = { error?: string };
type ServerClient = Awaited<ReturnType<typeof createClient>>;

const GONE = "This offer isn't there anymore.";
const NOT_YOURS = "Only the person offering can do that.";

/** A seat the person asking may see. Only people in its club can. */
async function visitSeat(seatId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };
  const [{ data: seat, error }, { data: requests, error: requestError }] = await Promise.all([
    supabase.from("open_seats").select("*").eq("id", seatId).maybeSingle(),
    supabase.from("open_seat_requests").select("id, user_id, status").eq("open_seat_id", seatId),
  ]);
  if (error || requestError) return { error: NOT_SAVED };
  if (!seat) return { error: GONE };
  const left = seatsLeft(seat.seats_available, requests.map((r) => r.status));
  return { supabase, userId: user.id, seat, requests, left, isOpen: seat.status === "open" && left > 0 && new Date(seat.reservation_datetime) > new Date() };
}

export async function offerSeats({ clubId, placeId, name, night, time, timeZone, seats, note }: {
  clubId: string;
  /** null when it was typed in by hand */
  placeId: string | null;
  name: string;
  /** "YYYY-MM-DD" and "19:30" */
  night: string; time: string; timeZone: string;
  seats: number; note: string;
}): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  const { supabase, userId, club } = visit;
  if (!club.open_seats_enabled) return { error: "Spare seats are turned off for this club." };

  const timezone = validTimeZone(timeZone);
  const at = bookedTime(night, time, timezone, new Date());
  if (!at) return { error: "Pick a time, on a night that hasn't gone by." };
  const problem = offerProblem({ restaurantName: name, at, seats }, new Date());
  if (problem) return { error: problem };

  const { data: seat, error } = await supabase
    .from("open_seats")
    .insert({
      club_id: clubId, created_by: userId, place_id: placeId,
      restaurant_name: name.trim().slice(0, SEAT_NAME_LENGTH),
      reservation_datetime: at, timezone, seats_available: seats,
      note: String(note ?? "").trim().slice(0, SEAT_NOTE_LENGTH) || null,
    })
    .select("id")
    .single();
  if (error) return { error: NOT_SAVED };

  runInBackground(emailSeatsOffered(seat.id));
  return {};
}

export async function askForSeat({ seatId }: { seatId: string }): Promise<Result> {
  const visit = await visitSeat(seatId);
  if ("error" in visit) return { error: visit.error };
  const { supabase, userId, seat, requests, isOpen } = visit;
  if (seat.created_by === userId) return { error: "This is your own offer." };
  if (!isOpen) return { error: "This one just went. You'll hear about the next one." };
  if (requests.some((r) => r.user_id === userId)) return {};

  const { error } = await supabase.from("open_seat_requests").insert({ open_seat_id: seatId, user_id: userId });
  if (error) return { error: NOT_SAVED };

  runInBackground(emailSeatWanted(seatId, userId));
  return {};
}

/** Only until it's answered */
export async function takeBackRequest({ seatId }: { seatId: string }): Promise<Result> {
  const visit = await visitSeat(seatId);
  if ("error" in visit) return { error: visit.error };
  const { data: gone, error } = await visit.supabase
    .from("open_seat_requests").delete().eq("open_seat_id", seatId).eq("user_id", visit.userId).eq("status", "pending").select("id");
  if (error) return { error: NOT_SAVED };
  return gone.length > 0 ? {} : { error: "They've already answered. Take another look." };
}

/** Ends an offer, and answers whoever is still waiting */
async function closeOffer(supabase: ServerClient, seatId: string, answer: "taken" | "off"): Promise<Result> {
  const { error } = await supabase.from("open_seats").update({ status: "closed" }).eq("id", seatId);
  if (error) return { error: NOT_SAVED };
  const { data: waiting, error: waitError } = await supabase
    .from("open_seat_requests").update({ status: "declined" }).eq("open_seat_id", seatId).eq("status", "pending").select("user_id");
  if (waitError) console.error("Couldn't answer the people waiting for a seat:", waitError.message);
  runInBackground(emailSeatAnswer(seatId, (waiting ?? []).map((r) => r.user_id), answer));
  return {};
}

export async function answerSeatRequest({ seatId, requestId, give }: { seatId: string; requestId: string; give: boolean }): Promise<Result> {
  const visit = await visitSeat(seatId);
  if ("error" in visit) return { error: visit.error };
  const { supabase, userId, seat, left, isOpen } = visit;
  if (seat.created_by !== userId) return { error: NOT_YOURS };
  if (give && !isOpen) return { error: "You've given all these seats away." };

  const { data: answered, error } = await supabase
    .from("open_seat_requests")
    .update({ status: give ? "confirmed" : "declined" })
    .eq("id", requestId).eq("open_seat_id", seatId).eq("status", "pending")
    .select("user_id");
  if (error) return { error: NOT_SAVED };
  if (answered.length === 0) return { error: "They took their request back." };

  runInBackground(emailSeatAnswer(seatId, [answered[0].user_id], give ? "given" : "no"));
  if (give && left === 1) {
    const { error: closeError } = await closeOffer(supabase, seatId, "taken");
    // The seat is given either way, and an offer with no seats left doesn't show
    if (closeError) console.error("Couldn't close an offer with no seats left:", seatId);
  }
  return {};
}

/** Seats already given stay given */
export async function takeDownOffer({ seatId }: { seatId: string }): Promise<Result> {
  const visit = await visitSeat(seatId);
  if ("error" in visit) return { error: visit.error };
  if (visit.seat.created_by !== visit.userId) return { error: NOT_YOURS };
  return closeOffer(visit.supabase, seatId, "off");
}
