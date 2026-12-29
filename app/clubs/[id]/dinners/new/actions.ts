"use server";

import { runInBackground } from "@/lib/background";
import { sendDinnerPollCreated } from "@/lib/email";
import { dinnerName, nightsProblem } from "@/lib/nights";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { validTimeZone } from "@/lib/timezone";
import { generateUnsubscribeUrl } from "@/lib/unsubscribe";

const FAILED = "Your dinner wasn't sent. Try again.";
const MAX_PLACES = 20;

type NewDinner = {
  clubId: string;
  /** "YYYY-MM-DD" */
  nights: string[];
  /** Already saved with saveRestaurant() */
  placeIds: string[];
  timeZone: string;
};

/** Saves a dinner with its nights and places, then emails the club. If any part fails, none of it stays. */
export async function sendDinner({ clubId, nights, placeIds, timeZone }: NewDinner): Promise<{ dinnerId: string } | { error: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "You've been signed out. Refresh this page to log in again." };

  const problem = nightsProblem(nights, new Date());
  if (problem) return { error: problem };
  if (!Array.isArray(placeIds) || placeIds.length > MAX_PLACES) return { error: `Add up to ${MAX_PLACES} places.` };

  const { data: membership } = await supabase
    .from("club_members")
    .select("clubs ( name )")
    .eq("club_id", clubId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) return { error: "Only members can plan a dinner for this club." };

  const title = dinnerName(nights);
  const { data: dinner, error } = await supabase
    .from("dinners")
    .insert({
      club_id: clubId, created_by: user.id, title, timezone: validTimeZone(timeZone),
      planning_stage: "date_voting", voting_open: false, suggestion_mode: "members", poll_min_options: 2, max_suggestions: null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("Couldn't save a dinner:", error.message);
    return { error: FAILED };
  }

  try {
    await saveNightsAndPlaces(supabase, { dinnerId: dinner.id, clubId, userId: user.id, nights, placeIds: [...new Set(placeIds)] });
  } catch (e) {
    console.error("Couldn't finish saving a dinner:", e instanceof Error ? e.message : e);
    // The access rules don't let people delete dinners themselves. Its nights, answers and places go with it
    const { error: undoError } = await createAdminClient().from("dinners").delete().eq("id", dinner.id);
    if (undoError) console.error("Couldn't undo a half-saved dinner:", undoError.message);
    return { error: FAILED };
  }

  runInBackground(emailClub({ dinnerId: dinner.id, clubId, hostId: user.id, clubName: membership.clubs?.name ?? "your club", title }));
  return { dinnerId: dinner.id };
}

async function saveNightsAndPlaces(
  supabase: Awaited<ReturnType<typeof createClient>>,
  { dinnerId, clubId, userId, nights, placeIds }: { dinnerId: string; clubId: string; userId: string; nights: string[]; placeIds: string[] }
): Promise<void> {
  const { data: poll } = await supabase
    .from("availability_polls")
    .insert({ club_id: clubId, created_by: userId, title: "When works for dinner?", dinner_id: dinnerId })
    .select("id")
    .single()
    .throwOnError();

  const { data: dates } = await supabase
    .from("availability_poll_dates")
    .insert(nights.map((night) => ({ poll_id: poll.id, proposed_date: night })))
    .select("id")
    .throwOnError();

  // Hosts can make the nights they offer. They can change that later
  await supabase
    .from("availability_responses")
    .insert(dates.map((date) => ({ poll_id: poll.id, user_id: userId, date_id: date.id, available: "yes" as const, none_of_the_above: false })))
    .throwOnError();

  if (placeIds.length > 0) {
    await supabase
      .from("poll_options")
      .insert(placeIds.map((placeId) => ({ dinner_id: dinnerId, place_id: placeId, suggested_by: userId })))
      .throwOnError();
  }
}

/** Everyone but the host, who doesn't need telling */
async function emailClub({ dinnerId, clubId, hostId, clubName, title }: {
  dinnerId: string; clubId: string; hostId: string; clubName: string; title: string;
}): Promise<void> {
  const { data: members } = await createAdminClient()
    .from("club_members")
    .select("users ( id, email, email_notifications )")
    .eq("club_id", clubId)
    .neq("user_id", hostId);

  const people = (members ?? []).flatMap(({ users }) => {
    const settings = users?.email_notifications as Record<string, boolean> | null | undefined;
    return users?.email && settings?.voting_open !== false ? [users] : [];
  });

  await Promise.allSettled(
    people.map((person) =>
      sendDinnerPollCreated({
        to: person.email,
        clubName,
        dinnerName: title,
        dinnerTheme: "No theme set",
        pollUrl: `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${clubId}/dinners/${dinnerId}`,
        unsubscribeUrl: generateUnsubscribeUrl(person.id, "voting_open"),
      })
    )
  );
}
