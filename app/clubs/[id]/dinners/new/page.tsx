import { notFound, redirect } from "next/navigation";
import { loadWishlist } from "@/lib/club-wishlist";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_TIME_ZONE, isoToZonedInput } from "@/lib/timezone";
import NewDinnerForm from "./NewDinnerForm";

export const metadata = { title: "New dinner | dinnerclub" };

export default async function NewDinnerPage(props: { params: Promise<{ id: string }> }) {
  const { id: clubId } = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(`/clubs/${clubId}/dinners/new`));

  // Any member can plan a dinner
  const [{ data: membership }, wishlist, { data: used }] = await Promise.all([
    supabase
      .from("club_members")
      .select("clubs ( name, emoji, city, color )")
      .eq("club_id", clubId)
      .eq("user_id", user.id)
      .maybeSingle(),
    loadWishlist(supabase, clubId),
    supabase.from("poll_options").select("place_id, dinners!inner ( club_id )").eq("dinners.club_id", clubId).is("removed_at", null),
  ]);
  if (!membership?.clubs) notFound();

  const usedIds = new Set((used ?? []).map((option) => option.place_id));

  return (
    <NewDinnerForm
      clubId={clubId}
      club={membership.clubs}
      wishlist={wishlist}
      ideas={wishlist.filter((place) => !usedIds.has(place.place_id)).slice(0, 3)}
      // The browser corrects this if it's already another day there
      serverToday={isoToZonedInput(new Date().toISOString(), DEFAULT_TIME_ZONE).slice(0, 10)}
    />
  );
}
