import { createAdminClient } from "@/lib/supabase/admin";
import { googleMapsUrl, safeBeliUrl } from "@/lib/place-links";
import { dinnerLinkState, dinnerNight, hostFirstName, upcomingNights, type DinnerLinkState, type DinnerNight } from "@/lib/dinner-link";

type AdminClient = ReturnType<typeof createAdminClient>;

/** Everything a stranger with the link may see. Don't add to it lightly. */
export type DinnerPreview = {
  clubName: string;
  clubEmoji: string | null;
  clubCity: string | null;
  clubColor: string | null;
  hostName: string | null;
  /** Still to come, "YYYY-MM-DD", in order */
  nights: string[];
  /** Once it's picked or booked */
  lockedNight: DinnerNight | null;
  /** Just the winner once there is one */
  places: { id: string; name: string; mapsUrl: string; beliUrl: string | null }[];
  placeDecided: boolean;
};

export type DinnerLink = {
  state: DinnerLinkState;
  clubId: string | null;
  clubName: string | null;
  preview: DinnerPreview | null;
};

/** A made-up dinner id isn't a valid uuid, which is just "not found". Anything else is a real failure. */
function check(error: { code?: string; message: string } | null) {
  if (error && error.code !== "22P02") throw new Error(`Couldn't load the dinner link: ${error.message}`);
}

/**
 * Looks up a shared dinner link. Uses the admin client, because people who aren't
 * in the club can't read any of this themselves, so every column is named here.
 */
export async function loadDinnerLink(token: string, dinnerId: string, userId: string | null): Promise<DinnerLink> {
  const admin = createAdminClient();

  const [{ data: invite, error: inviteError }, { data: dinner, error: dinnerError }] = await Promise.all([
    admin.from("invite_links").select("club_id, status, expires_at").eq("token", token).maybeSingle(),
    admin
      .from("dinners")
      .select("id, club_id, created_by, status, target_date, reservation_datetime, timezone, winning_restaurant_place_id")
      .eq("id", dinnerId)
      .maybeSingle(),
  ]);
  check(inviteError);
  check(dinnerError);

  const now = new Date();
  const state = dinnerLinkState({
    invite,
    dinner,
    isMember: await isClubMember(admin, dinner?.club_id ?? null, userId),
    now,
  });

  if (!dinner?.club_id || state === "not_found") {
    return { state: "not_found", clubId: null, clubName: null, preview: null };
  }
  const clubId = dinner.club_id;
  if (state === "member") return { state, clubId, clubName: null, preview: null };

  const { data: club, error: clubError } = await admin
    .from("clubs")
    .select("name, emoji, city, color")
    .eq("id", clubId)
    .single();
  if (clubError) throw new Error(`Couldn't load the dinner link: ${clubError.message}`);

  if (state === "invite_ended" || state === "cancelled") {
    return { state, clubId, clubName: club.name, preview: null };
  }

  const winner = dinner.winning_restaurant_place_id;
  const [hostName, nights, places] = await Promise.all([
    loadHostName(admin, dinner.created_by),
    loadNights(admin, dinner.id),
    winner ? loadPlaces(admin, [winner]) : loadSuggestedPlaces(admin, dinner.id),
  ]);

  return {
    state,
    clubId,
    clubName: club.name,
    preview: {
      clubName: club.name,
      clubEmoji: club.emoji,
      clubCity: club.city,
      clubColor: club.color,
      hostName,
      nights: upcomingNights(nights, now),
      lockedNight: dinnerNight(dinner),
      places,
      placeDecided: !!winner,
    },
  };
}

async function isClubMember(admin: AdminClient, clubId: string | null, userId: string | null): Promise<boolean> {
  if (!clubId || !userId) return false;
  const { data, error } = await admin
    .from("club_members")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();
  check(error);
  return !!data;
}

async function loadHostName(admin: AdminClient, hostId: string | null): Promise<string | null> {
  if (!hostId) return null;
  const { data } = await admin.from("users").select("name").eq("id", hostId).maybeSingle();
  return hostFirstName(data?.name);
}

async function loadNights(admin: AdminClient, dinnerId: string): Promise<string[]> {
  const { data: poll } = await admin.from("availability_polls").select("id").eq("dinner_id", dinnerId).maybeSingle();
  if (!poll) return [];
  const { data: dates } = await admin
    .from("availability_poll_dates")
    .select("proposed_date")
    .eq("poll_id", poll.id)
    .order("proposed_date");
  return (dates ?? []).map((d) => d.proposed_date);
}

async function loadSuggestedPlaces(admin: AdminClient, dinnerId: string): Promise<DinnerPreview["places"]> {
  const { data: options } = await admin
    .from("poll_options")
    .select("place_id")
    .eq("dinner_id", dinnerId)
    .is("removed_at", null)
    .order("created_at");
  return loadPlaces(admin, (options ?? []).map((o) => o.place_id));
}

/** Restaurants in the order asked for */
async function loadPlaces(admin: AdminClient, placeIds: string[]): Promise<DinnerPreview["places"]> {
  if (placeIds.length === 0) return [];
  const { data } = await admin.from("restaurant_cache").select("place_id, name, beli_url").in("place_id", placeIds);
  const places = new Map(
    (data ?? []).map((r) => [
      r.place_id,
      { id: r.place_id, name: r.name, mapsUrl: googleMapsUrl(r.name, r.place_id), beliUrl: safeBeliUrl(r.beli_url) },
    ])
  );
  return placeIds.flatMap((id) => places.get(id) ?? []);
}
