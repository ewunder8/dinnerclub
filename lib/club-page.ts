// Everything a club's page shows. The card on top and the tab below it load side by side,
// so what they share is cached: it's only read once for each visit.
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { dinnerEvent, type CalendarEvent } from "@/lib/calendar";
import { clubFacts, lately, whoCame, type Names } from "@/lib/club-history";
import { clubDinners } from "@/lib/dashboard";
import { ACTIVE, DINNER_COLUMNS, loadDinnerDetails, rows } from "@/lib/dashboard-data";
import { memberName, firstName } from "@/lib/member-name";
import { PAST_COLUMNS, loadPastDinners, whenItWas } from "@/lib/past-dinners";
import { placeLine } from "@/lib/place-text";
import { scoreText } from "@/lib/ratings";
import { loginPath } from "@/lib/return-path";
import { seatOffers, type SeatOffer } from "@/lib/seats";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type Member = {
  userId: string;
  name: string;
  avatarUrl: string | null;
  isOwner: boolean;
  isMainOwner: boolean;
  /** "Vegetarian, no shellfish", if they show it */
  diet: string | null;
  beli: string | null;
};

/** The club, and whoever is looking at it. Anyone who isn't in it gets "not found" */
export const loadClub = cache(async (clubId: string) => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(`/clubs/${clubId}`));

  const [{ data: club }, { count: dinnerCount }] = await Promise.all([
    supabase
      .from("clubs")
      .select("id, name, emoji, city, color, owner_id, members_can_invite, open_seats_enabled, club_members ( user_id, role, joined_at, users ( name, email, avatar_url, beli_username ) )")
      .eq("id", clubId)
      .maybeSingle(),
    supabase.from("dinners").select("id", { count: "exact", head: true }).eq("club_id", clubId),
  ]);
  const me = club?.club_members.find((member) => member.user_id === user.id);
  if (!club || !me) notFound();

  const isOwner = me.role === "owner";
  const names: Names = Object.fromEntries(club.club_members.map((m) => [m.user_id, firstName(m.users)]));
  return {
    supabase, club, names,
    userId: user.id,
    isOwner,
    isMainOwner: club.owner_id === user.id,
    canInvite: isOwner || club.members_can_invite,
    /** Nobody has joined and nothing is planned */
    isNew: club.club_members.length === 1 && dinnerCount === 0,
  };
});

/** What goes on the card, and what's in the works */
export const loadUnfinished = cache(async (clubId: string) => {
  const { supabase, club, userId } = await loadClub(clubId);
  const now = new Date();
  const dinners = await supabase.from("dinners").select(DINNER_COLUMNS).eq("club_id", clubId).in("status", [...ACTIVE]).then(rows);
  const details = await loadDinnerDetails({
    supabase, admin: createAdminClient(), userId, now, clubDinners: dinners, oneOffs: [],
    members: club.club_members.map((m) => ({ club_id: clubId, user_id: m.user_id })),
  });
  return clubDinners({ now, club, dinners: details });
});

export async function loadDinnersTab(clubId: string) {
  const { supabase, club, names, userId } = await loadClub(clubId);
  const now = new Date();
  const [{ works }, over, seats] = await Promise.all([
    loadUnfinished(clubId),
    supabase.from("dinners").select(PAST_COLUMNS).eq("club_id", clubId).in("status", ["completed", "cancelled"]).then(rows),
    club.open_seats_enabled ? loadSeats(clubId) : null,
  ]);
  const finished = await loadPastDinners(supabase, over.filter((d) => d.status === "completed"), now);

  return {
    works, seats,
    past: finished.slice(0, 3).map((d) => ({
      id: d.id, place: d.place?.name ?? d.title ?? "Dinner",
      about: [d.day, whoCame(d.going, names, userId)].filter(Boolean).join(". "),
      score: d.average === null ? null : scoreText(d.average),
    })),
    cancelled: over.filter((d) => d.status === "cancelled")
      .map((d) => ({ id: d.id, title: d.title || "Dinner", ...whenItWas(d, now) }))
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()),
    soFar: clubFacts({ dinners: finished, names, userId }),
  };
}

export type SeatView = SeatOffer & {
  /** Only once you have the seat */
  event: CalendarEvent | null;
};

async function loadSeats(clubId: string): Promise<SeatView[]> {
  const { supabase, club, names, userId } = await loadClub(clubId);
  const now = new Date();
  const seats = await supabase.from("open_seats").select("*").eq("club_id", clubId).gt("reservation_datetime", now.toISOString()).then(rows);
  if (seats.length === 0) return [];
  const placeIds = seats.flatMap((seat) => seat.place_id ?? []);
  const [requests, places] = await Promise.all([
    supabase.from("open_seat_requests").select("id, open_seat_id, user_id, status").in("open_seat_id", seats.map((seat) => seat.id)).order("created_at").then(rows),
    placeIds.length ? supabase.from("restaurant_cache").select("place_id, address, phone").in("place_id", placeIds).then(rows) : [],
  ]);

  const offers = seatOffers({
    userId, now,
    nameOf: (id) => names[id] ?? "Someone",
    seats: seats.map((seat) => ({
      id: seat.id, createdBy: seat.created_by, restaurantName: seat.restaurant_name, at: seat.reservation_datetime, timezone: seat.timezone,
      seats: seat.seats_available, note: seat.note, status: seat.status,
      requests: requests.filter((r) => r.open_seat_id === seat.id).map((r) => ({ id: r.id, userId: r.user_id, status: r.status })),
    })),
  });
  return offers.map((offer) => {
    const seat = seats.find((s) => s.id === offer.id)!;
    const place = places.find((p) => p.place_id === seat.place_id);
    return {
      ...offer,
      event: offer.asked === "yes"
        ? dinnerEvent({
          dinnerId: seat.id, who: club.name, at: seat.reservation_datetime, confirmation: null,
          place: { name: seat.restaurant_name, address: place?.address ?? null, phone: place?.phone ?? null },
          url: `${process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app"}/clubs/${clubId}`,
        })
        : null,
    };
  });
}

export type SavedPlace = { id: string; placeId: string; name: string; about: string; note: string | null; addedBy: string; canRemove: boolean };

export async function loadPlacesTab(clubId: string): Promise<SavedPlace[]> {
  const { supabase, names, userId, isOwner } = await loadClub(clubId);
  const saved = await supabase.from("club_wishlist").select("id, place_id, note, added_by").eq("club_id", clubId).order("created_at", { ascending: false }).then(rows);
  if (saved.length === 0) return [];
  const places = await supabase.from("restaurant_cache").select("place_id, name, address, types").in("place_id", saved.map((s) => s.place_id)).then(rows);
  return saved.flatMap((s) => {
    const place = places.find((p) => p.place_id === s.place_id);
    return place
      ? [{
        id: s.id, placeId: s.place_id, name: place.name, about: placeLine(place), note: s.note,
        addedBy: s.added_by === userId ? "You added this" : `${names[s.added_by] ?? "Someone who left"} added this`,
        canRemove: isOwner || s.added_by === userId,
      }]
      : [];
  });
}

const RECENT_DAYS = 365;

export async function loadPeopleTab(clubId: string) {
  const { supabase, club, names, userId } = await loadClub(clubId);
  const now = new Date();
  const since = new Date(now.getTime() - RECENT_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const memberIds = club.club_members.map((m) => m.user_id);

  const [diets, dinners, saved] = await Promise.all([
    // The access rules hide this column, so it's read here for people who chose to show it
    createAdminClient().from("users").select("id, dietary_restrictions").in("id", memberIds).eq("dietary_public", true).then(rows),
    supabase.from("dinners").select(PAST_COLUMNS).eq("club_id", clubId).neq("status", "cancelled").gt("created_at", since).then(rows),
    supabase.from("club_wishlist").select("added_by, place_id, created_at").eq("club_id", clubId).gt("created_at", since).then(rows),
  ]);
  const placeIds = [...new Set([...dinners.flatMap((d) => d.winning_restaurant_place_id ?? []), ...saved.map((s) => s.place_id)])];
  const places = placeIds.length ? await supabase.from("restaurant_cache").select("place_id, name").in("place_id", placeIds).then(rows) : [];
  const placeName = (id: string | null) => places.find((p) => p.place_id === id)?.name;
  const who = (id: string) => (id === userId ? "You" : names[id] ?? "Someone");

  const rank = (m: { user_id: string; role: string }) => (m.user_id === userId ? 0 : m.user_id === club.owner_id ? 1 : m.role === "owner" ? 2 : 3);
  return {
    members: [...club.club_members].sort((a, b) => rank(a) - rank(b) || a.joined_at.localeCompare(b.joined_at)).map((m): Member => ({
      userId: m.user_id, name: memberName(m.users), avatarUrl: m.users.avatar_url, isOwner: m.role === "owner", isMainOwner: m.user_id === club.owner_id,
      diet: diets.find((d) => d.id === m.user_id)?.dietary_restrictions?.join(", ") || null,
      beli: m.users.beli_username,
    })),
    lately: lately({
      now,
      // Whoever started the club didn't join it
      joined: club.club_members.filter((m) => m.user_id !== club.owner_id).map((m) => ({ name: who(m.user_id), at: m.joined_at })),
      planned: dinners.filter((d) => d.status !== "completed").map((d) => ({ name: who(d.created_by ?? ""), at: d.created_at })),
      eaten: dinners.flatMap((d) => {
        const place = placeName(d.winning_restaurant_place_id);
        return d.status === "completed" && place ? [{ place, at: whenItWas(d, now).at }] : [];
      }),
      saved: saved.flatMap((s) => {
        const place = placeName(s.place_id);
        return place ? [{ name: who(s.added_by), place, at: s.created_at }] : [];
      }),
    }),
  };
}
