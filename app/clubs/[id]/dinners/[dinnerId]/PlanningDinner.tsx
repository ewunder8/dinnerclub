import { notFound } from "next/navigation";
import Link from "next/link";
import Notes from "@/components/dinner/Notes";
import TopBar from "@/components/TopBar";
import { barButton } from "@/components/styles";
import { loadWishlist } from "@/lib/club-wishlist";
import { getClubDietaryNeeds } from "@/lib/dietary";
import type { NightPoll } from "@/lib/dinner-nights";
import { hostedBy, memberName } from "@/lib/member-name";
import { formatNight, todayIn } from "@/lib/nights";
import { canSuggest } from "@/lib/poll";
import type { createClient } from "@/lib/supabase/server";
import type { Dinner } from "@/lib/supabase/database.types";
import NightsView from "./NightsView";
import PlacesView, { type PlaceOption } from "./PlacesView";

type Props = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  dinner: Dinner;
  /** Only while picking a night */
  poll: NightPoll | null;
  clubId: string;
  userId: string;
  isHost: boolean;
  canCancel: boolean;
  shareUrl: string;
};

/** A club dinner until its place is picked: first the night, then the place. */
export default async function PlanningDinner({ supabase, dinner, poll, clubId, userId, isHost, canCancel, shareUrl }: Props) {
  const [{ data: club }, { data: rawCohosts }, { data: rawComments }] = await Promise.all([
    supabase
      .from("clubs")
      .select("id, name, emoji, city, color, club_members ( user_id, users ( name, email ) )")
      .eq("id", clubId)
      .single(),
    supabase.from("dinner_cohosts").select("user_id").eq("dinner_id", dinner.id),
    supabase
      .from("dinner_comments")
      .select("id, user_id, body, users ( name, email )")
      .eq("dinner_id", dinner.id)
      .order("created_at", { ascending: true }),
  ]);
  if (!club) notFound();

  const members = club.club_members.map((m) => ({ id: m.user_id, name: memberName(m.users) }));
  // Whoever made the dinner first, then cohosts
  const hosts = [dinner.created_by, ...(rawCohosts ?? []).map((c) => c.user_id)].flatMap((id) => members.find((m) => m.id === id) ?? []);

  const shared = { dinnerId: dinner.id, club, hostedBy: hostedBy(hosts, userId), userId, isHost, shareUrl };
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title={dinner.title ?? "Dinner"} back={`/clubs/${clubId}`}>
        {(isHost || canCancel) && <Link href={`/clubs/${clubId}/dinners/${dinner.id}/edit`} className={barButton}>Edit</Link>}
      </TopBar>
      <Choosing {...shared} supabase={supabase} dinner={dinner} poll={poll} members={members}>
        <Notes
          dinnerId={dinner.id}
          userId={userId}
          notes={(rawComments ?? []).map((note) => ({ id: note.id, userId: note.user_id, name: note.user_id === userId ? "You" : memberName(note.users), body: note.body }))}
          open
        />
      </Choosing>
    </main>
  );
}

type Member = { id: string; name: string };
type StageProps = {
  supabase: Props["supabase"];
  dinner: Dinner;
  dinnerId: string;
  club: { id: string; name: string; emoji: string | null; city: string | null; color: string | null };
  hostedBy: string | null;
  members: Member[];
  userId: string;
  isHost: boolean;
  shareUrl: string;
  children: React.ReactNode;
};

/** The night, then the place */
async function Choosing({ supabase, dinner, poll, members, children, ...shared }: StageProps & { poll: NightPoll | null }) {
  const [{ data: rawOptions }, { data: responses }, { data: votes }, wishlist, dietaryNeeds] = await Promise.all([
    supabase.from("poll_options").select("*").eq("dinner_id", dinner.id).is("removed_at", null).order("created_at"),
    poll
      ? supabase.from("availability_responses").select("user_id, date_id, available, none_of_the_above").eq("poll_id", poll.id)
      : { data: [] },
    supabase.from("votes").select("*").eq("dinner_id", dinner.id),
    loadWishlist(supabase, shared.club.id),
    poll ? [] : getClubDietaryNeeds(shared.club.id),
  ]);

  const { data: restaurants } = rawOptions?.length
    ? await supabase.from("restaurant_cache").select("*").in("place_id", rawOptions.map((o) => o.place_id))
    : { data: [] };
  const restaurantOf = new Map((restaurants ?? []).map((r) => [r.place_id, r]));
  // Someone who left the club no longer counts
  const memberIds = new Set(members.map((m) => m.id));
  const options: PlaceOption[] = (rawOptions ?? []).flatMap((option) => {
    const restaurant_cache = restaurantOf.get(option.place_id);
    if (!restaurant_cache) return [];
    return [{ ...option, restaurant_cache, votes: (votes ?? []).filter((v) => v.option_id === option.id && memberIds.has(v.user_id)) }];
  });

  const names = members.map(({ id, name }) => ({ id, name }));
  // Suggesting goes on next to the vote, until a place is picked
  const maySuggest = canSuggest({ ...dinner, voting_open: false }, shared.isHost, options.length);

  if (poll) {
    return (
      <NightsView
        {...shared}
        nights={poll.nights}
        members={names}
        responses={responses ?? []}
        places={options.map((o) => ({ id: o.place_id, name: o.restaurant_cache.name }))}
        today={todayIn(dinner.timezone)}
        canSuggest={maySuggest}
        wishlist={wishlist}
      >
        {children}
      </NightsView>
    );
  }
  return (
    <PlacesView
      {...shared}
      night={dinner.target_date && formatNight(dinner.target_date.slice(0, 10))}
      options={options}
      members={names}
      votingOpen={dinner.voting_open}
      canSuggest={maySuggest}
      wishlist={wishlist}
      dietaryNeeds={dietaryNeeds}
    >
      {children}
    </PlacesView>
  );
}
