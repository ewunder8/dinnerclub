import { createAdminClient } from "@/lib/supabase/admin";
import { hostFirstName } from "@/lib/dinner-link";
import { oneOffLinkState, type OneOffLinkState } from "@/lib/one-off-link";

/** Everything a stranger with the link may see. Don't add to it lightly. */
export type OneOffPreview = {
  title: string;
  emoji: string;
  hostName: string | null;
  at: string | null;
  timeZone: string | null;
  restaurantName: string | null;
};

export type OneOffLink = {
  state: OneOffLinkState;
  dinnerId: string | null;
  preview: OneOffPreview | null;
};

function check(error: { message: string } | null) {
  if (error) throw new Error(`Couldn't load the dinner link: ${error.message}`);
}

/**
 * Looks up a one-off dinner's link. Uses the admin client, because guests can't
 * read the dinner themselves until they've answered.
 */
export async function loadOneOffLink(token: string, userId: string | null): Promise<OneOffLink> {
  const admin = createAdminClient();

  const { data: invite, error: inviteError } = await admin
    .from("invite_links")
    .select("dinner_id, status, expires_at")
    .eq("token", token)
    .is("club_id", null)
    .maybeSingle();
  check(inviteError);
  if (!invite?.dinner_id) return { state: "not_found", dinnerId: null, preview: null };
  const dinnerId = invite.dinner_id;

  const { data: dinner, error: dinnerError } = await admin
    .from("dinners")
    .select("title, emoji, target_date, timezone, created_by, status, winning_restaurant_place_id")
    .eq("id", dinnerId)
    .is("club_id", null)
    .maybeSingle();
  check(dinnerError);
  if (!dinner) return { state: "not_found", dinnerId: null, preview: null };

  const [isGuest, host, restaurant] = await Promise.all([
    isOnTheList(admin, dinnerId, dinner.created_by, userId),
    dinner.created_by
      ? admin.from("users").select("name").eq("id", dinner.created_by).maybeSingle()
      : { data: null, error: null },
    dinner.winning_restaurant_place_id
      ? admin.from("restaurant_cache").select("name").eq("place_id", dinner.winning_restaurant_place_id).maybeSingle()
      : { data: null, error: null },
  ]);
  check(host.error);
  check(restaurant.error);

  return {
    state: oneOffLinkState({ invite, dinner, isGuest, now: new Date() }),
    dinnerId,
    preview: {
      title: dinner.title ?? "Dinner",
      emoji: dinner.emoji ?? "🍽️",
      hostName: hostFirstName(host.data?.name),
      at: dinner.target_date,
      timeZone: dinner.timezone,
      restaurantName: restaurant.data?.name ?? null,
    },
  };
}

/** Hosting, or already answered */
async function isOnTheList(
  admin: ReturnType<typeof createAdminClient>,
  dinnerId: string,
  createdBy: string | null,
  userId: string | null
): Promise<boolean> {
  if (!userId) return false;
  if (userId === createdBy) return true;
  const [rsvp, cohost] = await Promise.all([
    admin.from("rsvps").select("user_id").eq("dinner_id", dinnerId).eq("user_id", userId).maybeSingle(),
    admin.from("dinner_cohosts").select("user_id").eq("dinner_id", dinnerId).eq("user_id", userId).maybeSingle(),
  ]);
  check(rsvp.error);
  check(cohost.error);
  return !!rsvp.data || !!cohost.data;
}
