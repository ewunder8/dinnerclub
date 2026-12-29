import { notFound, redirect } from "next/navigation";
import EditDinner from "@/components/dinner/EditDinner";
import { loadWishlist } from "@/lib/club-wishlist";
import { loadEditDinner } from "@/lib/dinner-page";
import { memberName } from "@/lib/member-name";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Edit this dinner | dinnerclub" };

export default async function EditClubDinnerPage(props: { params: Promise<{ id: string; dinnerId: string }> }) {
  const { id: clubId, dinnerId } = await props.params;
  const path = `/clubs/${clubId}/dinners/${dinnerId}`;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(`${path}/edit`));

  const [{ data: dinner }, { data: club }, { data: cohosts }, { data: rsvps }, { data: options }, wishlist] = await Promise.all([
    supabase.from("dinners").select("*").eq("id", dinnerId).eq("club_id", clubId).maybeSingle(),
    supabase.from("clubs").select("city, club_members ( user_id, role, users ( name, email ) )").eq("id", clubId).maybeSingle(),
    supabase.from("dinner_cohosts").select("user_id").eq("dinner_id", dinnerId),
    supabase.from("rsvps").select("user_id").eq("dinner_id", dinnerId),
    supabase.from("poll_options").select("place_id").eq("dinner_id", dinnerId).is("removed_at", null),
    loadWishlist(supabase, clubId),
  ]);
  const me = club?.club_members.find((member) => member.user_id === user.id);
  if (!dinner || !club || !me) notFound();

  const isCreator = dinner.created_by === user.id;
  const isHost = isCreator || !!cohosts?.some((cohost) => cohost.user_id === user.id);
  const canCancel = isCreator || me.role === "owner";
  if ((!isHost && !canCancel) || dinner.status === "cancelled" || dinner.status === "completed") redirect(path);

  const placeIds = [...new Set([dinner.winning_restaurant_place_id, ...(options ?? []).map((o) => o.place_id)].filter((id) => id !== null))];
  const { data: places } = placeIds.length
    ? await supabase.from("restaurant_cache").select("place_id, name, address, types").in("place_id", placeIds)
    : { data: [] };
  const place = places?.find((p) => p.place_id === dinner.winning_restaurant_place_id) ?? null;
  const suggested = (places ?? []).filter((p) => p !== place);

  const people = club.club_members.map((member) => ({ id: member.user_id, name: memberName(member.users) }));
  const decided = dinner.planning_stage === "winner" || dinner.status === "confirmed";

  return (
    <EditDinner
      {...await loadEditDinner(dinner, { userId: user.id, people, rsvps: rsvps ?? [], place })}
      path={path}
      isHost={isHost}
      canCancel={canCancel}
      moves={{ night: dinner.planning_stage !== "date_voting" || dinner.status === "confirmed", place: decided }}
      ideas={[...suggested, ...wishlist.filter((saved) => !placeIds.includes(saved.place_id))]}
      city={club.city}
      cohosts={isCreator ? { people: people.filter(({ id }) => id !== user.id), ids: (cohosts ?? []).map((cohost) => cohost.user_id) } : null}
    />
  );
}
