import { momentWhen, sendSeatAnswer, sendSeatsOffered, sendSeatWanted } from "@/lib/email";
import { clubRecipients, emailEach, oneRecipient } from "@/lib/email-recipients";
import { firstName } from "@/lib/member-name";
import { createAdminClient } from "@/lib/supabase/admin";

// Emails about spare seats at someone's table. Call these after saving, inside runInBackground().

type AdminClient = ReturnType<typeof createAdminClient>;

async function loadSeat(admin: AdminClient, seatId: string) {
  const { data: seat } = await admin
    .from("open_seats")
    .select("club_id, created_by, restaurant_name, reservation_datetime, timezone, seats_available, note")
    .eq("id", seatId)
    .single()
    .throwOnError();
  const [{ data: club }, posterName] = await Promise.all([
    admin.from("clubs").select("name, emoji, color").eq("id", seat.club_id).single().throwOnError(),
    nameOf(admin, seat.created_by),
  ]);
  return {
    seat,
    posterName,
    shared: { club, restaurantName: seat.restaurant_name, when: momentWhen(seat.reservation_datetime, seat.timezone) },
    clubUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app"}/clubs/${seat.club_id}`,
  };
}

async function nameOf(admin: AdminClient, userId: string): Promise<string> {
  const { data } = await admin.from("users").select("name, email").eq("id", userId).maybeSingle();
  return firstName(data);
}

export async function emailSeatsOffered(seatId: string) {
  const admin = createAdminClient();
  const { seat, posterName, shared, clubUrl } = await loadSeat(admin, seatId);
  const people = await clubRecipients(admin, seat.club_id, "open_seat_posted", [seat.created_by]);
  await emailEach(people, (to) =>
    sendSeatsOffered(to, { ...shared, posterName, seats: seat.seats_available, note: seat.note, url: `${clubUrl}#spare-seats` }));
}

export async function emailSeatWanted(seatId: string, requesterId: string) {
  const admin = createAdminClient();
  const { seat, shared, clubUrl } = await loadSeat(admin, seatId);
  const [poster, requesterName] = await Promise.all([
    oneRecipient(admin, seat.created_by, "open_seat_update"), nameOf(admin, requesterId),
  ]);
  await emailEach(poster, (to) => sendSeatWanted(to, { ...shared, requesterName, url: `${clubUrl}#spare-seats` }));
}

export async function emailSeatAnswer(requestId: string) {
  const admin = createAdminClient();
  const { data: request } = await admin
    .from("open_seat_requests").select("open_seat_id, user_id, status").eq("id", requestId).single().throwOnError();
  const given = request.status === "confirmed";
  const [{ posterName, shared, clubUrl }, requester] = await Promise.all([
    loadSeat(admin, request.open_seat_id), oneRecipient(admin, request.user_id, "open_seat_update"),
  ]);
  await emailEach(requester, (to) =>
    sendSeatAnswer(to, { ...shared, given, posterName, url: given ? `${clubUrl}#spare-seats` : `${clubUrl}/dinners/new` }));
}
