import { notFound } from "next/navigation";
import Link from "next/link";
import ClubCard, { CardNight } from "@/components/ClubCard";
import PlaceLinks from "@/components/PlaceLinks";
import ShareActions from "@/components/ShareActions";
import TopBar from "@/components/TopBar";
import { clubColors } from "@/lib/club-colors";
import { loadWishlist } from "@/lib/club-wishlist";
import { getClubDietaryNeeds } from "@/lib/dietary";
import type { NightPoll } from "@/lib/dinner-nights";
import { hostedBy, memberName } from "@/lib/member-name";
import { formatNight, todayIn } from "@/lib/nights";
import { shortAddress } from "@/lib/place-text";
import { canSuggest } from "@/lib/poll";
import type { createClient } from "@/lib/supabase/server";
import type { Dinner, ReservationAttempt, RestaurantCache, User } from "@/lib/supabase/database.types";
import CancelDinnerButton from "./CancelDinnerButton";
import DinnerComments from "./DinnerComments";
import NightsView from "./NightsView";
import PlacesView, { type PlaceOption } from "./PlacesView";
import RsvpPanel from "./RsvpPanel";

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

/** A club dinner until its table is booked: pick a night, pick a place, then who's coming. */
export default async function PlanningDinner({ supabase, dinner, poll, clubId, userId, isHost, canCancel, shareUrl }: Props) {
  const [{ data: club }, { data: rawCohosts }, { data: rawComments }] = await Promise.all([
    supabase
      .from("clubs")
      .select("id, name, emoji, city, color, club_members ( user_id, users ( name, email, avatar_url ) )")
      .eq("id", clubId)
      .single(),
    supabase.from("dinner_cohosts").select("user_id").eq("dinner_id", dinner.id),
    supabase
      .from("dinner_comments")
      .select("id, user_id, body, created_at, users ( name, email )")
      .eq("dinner_id", dinner.id)
      .order("created_at", { ascending: true }),
  ]);
  if (!club) notFound();

  const members = club.club_members.map((m) => ({ id: m.user_id, name: memberName(m.users), avatarUrl: m.users?.avatar_url ?? null }));
  // Whoever made the dinner first, then cohosts
  const hosts = [dinner.created_by, ...(rawCohosts ?? []).map((c) => c.user_id)].flatMap((id) => members.find((m) => m.id === id) ?? []);

  const shared = { dinnerId: dinner.id, club, hostedBy: hostedBy(hosts, userId), userId, isHost, shareUrl };
  const footer = (
    <>
      <DinnerComments
        dinnerId={dinner.id}
        userId={userId}
        comments={(rawComments ?? []).map(({ users, ...comment }) => ({ ...comment, author_name: memberName(users) }))}
      />
      {canCancel && <div className="flex justify-end"><CancelDinnerButton dinnerId={dinner.id} clubId={clubId} /></div>}
    </>
  );

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title={dinner.title ?? "Dinner"} back={`/clubs/${clubId}`}>
        {isHost && (
          <Link href={`/clubs/${clubId}/dinners/${dinner.id}/edit`} className="inline-flex items-center min-h-[44px] px-3 rounded-full border border-white/30 text-[15px] font-bold hover:bg-white/10 transition-colors">
            Edit
          </Link>
        )}
      </TopBar>
      {dinner.planning_stage === "winner"
        ? <Decided {...shared} supabase={supabase} dinner={dinner} members={members}>{footer}</Decided>
        : <Choosing {...shared} supabase={supabase} dinner={dinner} poll={poll} members={members}>{footer}</Choosing>}
    </main>
  );
}

type Member = { id: string; name: string; avatarUrl: string | null };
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

/** The place is picked. Booking a table and who's coming follow under the card. */
async function Decided({ supabase, dinner, dinnerId, club, hostedBy, members, userId, isHost, shareUrl, children }: StageProps) {
  const [{ data: place }, { data: rsvps }, { data: attempts }] = await Promise.all([
    dinner.winning_restaurant_place_id
      ? supabase.from("restaurant_cache").select("*").eq("place_id", dinner.winning_restaurant_place_id).maybeSingle()
      : { data: null as RestaurantCache | null },
    supabase.from("rsvps").select("user_id, status, plus_ones").eq("dinner_id", dinnerId),
    supabase
      .from("reservation_attempts")
      .select("*, users ( id, name, email, avatar_url )")
      .eq("dinner_id", dinnerId)
      .in("status", ["attempting", "waitlisted", "succeeded"])
      .order("created_at", { ascending: true }),
  ]);

  const c = clubColors(club.color);
  return (
    <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
      <h2 className="font-sans font-extrabold text-2xl">Dinner&apos;s on.</h2>
      <ClubCard name={club.name} emoji={club.emoji} city={hostedBy ?? club.city} color={club.color} seal="Decided">
        {dinner.target_date && (
          <CardNight
            color={club.color}
            when={formatNight(dinner.target_date.slice(0, 10))}
            where={place && (
              <>
                {place.name}
                {place.address && <span className="block text-sm font-normal mt-0.5" style={{ color: c.smallText }}>{shortAddress(place.address)}</span>}
              </>
            )}
          />
        )}
        {place && <div className="flex gap-5 -my-2"><PlaceLinks place={place} className="" /></div>}
      </ClubCard>

      <div className="pt-2">
        <ShareActions
          message={place ? `We're going to ${place.name}! RSVP for ${dinner.title ?? "our next dinner"} 🎉` : `RSVP for ${dinner.title ?? "our next dinner"} 🎉`}
          url={shareUrl}
        />
      </div>

      <RsvpPanel
        dinnerId={dinnerId}
        clubId={club.id}
        userId={userId}
        isCreator={isHost}
        members={members.map((m) => {
          const rsvp = rsvps?.find((r) => r.user_id === m.id);
          return {
            userId: m.id, name: m.name, avatarUrl: m.avatarUrl, plus_ones: rsvp?.plus_ones ?? 0,
            status: rsvp?.status === "going" || rsvp?.status === "not_going" ? rsvp.status : null,
          };
        })}
        attempts={(attempts ?? []) as unknown as (ReservationAttempt & { users: User })[]}
        topOptions={place ? [{ place_id: place.place_id, name: place.name }] : []}
        dinnerStatus={dinner.status}
        targetDate={dinner.target_date}
        plusOnesEnabled={dinner.plus_ones_enabled}
        plusOnesMax={dinner.plus_ones_max}
      />
      {children}
    </div>
  );
}
