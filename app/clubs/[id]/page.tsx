import { createClient } from "@/lib/supabase/server";
import { notFound, redirect } from "next/navigation";
import { extractCuisineFromTypes } from "@/lib/places";
import UserAvatar from "@/components/UserAvatar";
import NavUser from "@/components/NavUser";
import Link from "next/link";

import InviteButton from "./InviteButton";
import EmailInviteForm from "./EmailInviteForm";
import LeaveClubButton from "./LeaveClubButton";
import RemoveMemberButton from "./RemoveMemberButton";
import CoOwnerButton from "./CoOwnerButton";
import WishlistSection from "./WishlistSection";
import OpenSeatsSection from "./OpenSeatsSection";
import ActiveDinnerCard from "./ActiveDinnerCard";
import ActivityFeed from "./ActivityFeed";
import DinnersList from "./DinnersList";

export default async function ClubPage(props: {
  params: Promise<{ id: string }>;
}) {
  const params = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  // Fetch user profile + club in parallel
  const [{ data: profile }] = await Promise.all([
    supabase.from("users").select("name, avatar_url").eq("id", user.id).single(),
  ]);
  const displayName = profile?.name || user.email || "?";

  // Fetch club + members
  const { data: club } = await supabase
    .from("clubs")
    .select(`
      *,
      club_members (
        id, role,
        users ( id, name, email, avatar_url, beli_username )
      )
    `)
    .eq("id", params.id)
    .single();

  if (!club) notFound();

  // Verify the current user is a member
  const currentMembership = club.club_members.find(
    (m: { id: string; users: { id: string }; role: string }) => m.users.id === user.id
  );
  if (!currentMembership) notFound();

  const isOwner = currentMembership.role === "owner";
  const isMainOwner = isOwner && club.owner_id === user.id;

  // Fetch dinners for this club
  const { data: dinners } = await supabase
    .from("dinners")
    .select("id, status, planning_stage, created_at, winning_restaurant_place_id, title, theme_cuisine, theme_neighborhood, reservation_datetime, target_date, timezone")
    .eq("club_id", params.id)
    .order("created_at", { ascending: false });

  // Fetch restaurant names for dinners that have a winner
  const placeIds = (dinners ?? [])
    .map((d) => d.winning_restaurant_place_id)
    .filter(Boolean) as string[];

  const restaurantNameMap: Record<string, string> = {};
  const restaurantTypesMap: Record<string, string[] | null> = {};
  if (placeIds.length > 0) {
    const { data: restaurants } = await supabase
      .from("restaurant_cache")
      .select("place_id, name, types")
      .in("place_id", placeIds);
    for (const r of restaurants ?? []) {
      restaurantNameMap[r.place_id] = r.name;
      restaurantTypesMap[r.place_id] = r.types;
    }
  }

  // Fetch wishlist
  const { data: rawWishlist } = await supabase
    .from("club_wishlist")
    .select("id, place_id, note, added_by, created_at, users ( name, email )")
    .eq("club_id", params.id)
    .order("created_at", { ascending: false });

  const wishlistPlaceIds = (rawWishlist ?? []).map((w) => w.place_id);
  const wishlistRestaurantMap: Record<string, { name: string; address: string | null }> = {};
  if (wishlistPlaceIds.length > 0) {
    const { data: wRestaurants } = await supabase
      .from("restaurant_cache")
      .select("place_id, name, address")
      .in("place_id", wishlistPlaceIds);
    for (const r of wRestaurants ?? []) {
      wishlistRestaurantMap[r.place_id] = { name: r.name, address: r.address };
    }
  }

  const wishlistItems = (rawWishlist ?? []).map((w) => {
    const u = w.users as unknown as { name: string | null; email: string } | null;
    const r = wishlistRestaurantMap[w.place_id];
    return {
      id: w.id,
      place_id: w.place_id,
      note: w.note,
      added_by: w.added_by,
      created_at: w.created_at,
      restaurant_name: r?.name ?? "Unknown",
      restaurant_address: r?.address ?? null,
      adder_name: u?.name || u?.email?.split("@")[0] || "Someone",
    };
  });

  // Fetch open seats with requests
  const { data: rawOpenSeats } = await supabase
    .from("open_seats")
    .select(`
      *,
      users ( name, email ),
      open_seat_requests ( id, user_id, status, created_at, users ( name, email ) )
    `)
    .eq("club_id", params.id)
    .order("reservation_datetime", { ascending: true });

  const openSeats = (rawOpenSeats ?? []).map((s: any) => ({
    id: s.id,
    club_id: s.club_id,
    created_by: s.created_by,
    restaurant_name: s.restaurant_name,
    place_id: s.place_id,
    reservation_datetime: s.reservation_datetime,
    timezone: s.timezone,
    seats_available: s.seats_available,
    note: s.note,
    status: s.status as "open" | "closed",
    created_at: s.created_at,
    poster_name: s.users?.name || s.users?.email?.split("@")[0] || "Someone",
    requests: (s.open_seat_requests ?? []).map((r: any) => ({
      id: r.id,
      user_id: r.user_id,
      status: r.status as "pending" | "confirmed" | "declined",
      user_name: r.users?.name || r.users?.email?.split("@")[0] || "Someone",
      created_at: r.created_at,
    })),
  }));

  // Fetch confirmed open seat requests for current user (show as upcoming dinners)
  const { data: rawConfirmedSeats } = await supabase
    .from("open_seat_requests")
    .select("id, open_seats ( restaurant_name, reservation_datetime, timezone )")
    .eq("user_id", user.id)
    .eq("status", "confirmed");

  const confirmedSeats = (rawConfirmedSeats ?? [])
    .map((r: any) => {
      const seat = r.open_seats;
      if (!seat) return null;
      return {
        id: r.id,
        restaurantName: seat.restaurant_name as string,
        reservationDatetime: seat.reservation_datetime as string,
        timezone: seat.timezone as string | null,
      };
    })
    .filter(Boolean) as { id: string; restaurantName: string; reservationDatetime: string; timezone: string | null }[];

  // Owners can always invite; members only when the club allows it (also enforced by RLS)
  const canInvite = isOwner || (club as any).members_can_invite;

  // Fetch active, non-expired invite link — auto-generate one if none exists
  let { data: invite } = await supabase
    .from("invite_links")
    .select("token, expires_at")
    .eq("club_id", params.id)
    .eq("status", "active")
    .gt("expires_at", new Date().toISOString())
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!invite && canInvite) {
    const { generateInviteToken, getInviteExpiry } = await import("@/lib/utils");
    const token = generateInviteToken();
    const expiresAt = getInviteExpiry().toISOString();
    await supabase.from("invite_links").insert({
      club_id: params.id,
      created_by: user.id,
      token,
      expires_at: expiresAt,
      status: "active",
    });
    invite = { token, expires_at: expiresAt };
  }

  const members = club.club_members as {
    id: string;
    role: string;
    users: { id: string; name: string; email: string; avatar_url: string | null; beli_username: string | null };
  }[];

  const hasCompletedDinner = (dinners ?? []).some((d) => d.status === "completed");
  const hasAnyDinner = (dinners ?? []).length > 0;
  const isNewClub = members.length === 1 && !hasCompletedDinner && !hasAnyDinner;

  return (
    <main className="min-h-screen bg-snow">
      {/* Nav */}
      <nav className="bg-slate px-4 py-4 flex items-center gap-3">
        <Link href="/dashboard" className="inline-flex items-center justify-center border border-white/20 hover:bg-white/10 transition-colors text-white w-9 h-9 rounded-full text-lg leading-none shrink-0">←</Link>
        <h1 className="flex-1 min-w-0 font-sans text-base font-bold text-white text-center leading-tight">{club.name}</h1>
        <div className="flex justify-end shrink-0">
          <NavUser name={profile?.name} email={user.email} avatarUrl={profile?.avatar_url} />
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-10 flex flex-col gap-8">

        {/* Club header */}
        <div className="text-center pt-2 pb-4">
          <div className="text-6xl mb-3">{club.emoji}</div>
          <h2 className="font-sans text-2xl font-bold text-ink">{club.name}</h2>
          {club.city && <p className="text-ink-muted text-sm mt-1">{club.city}</p>}
          {isOwner && (
            <Link
              href={`/clubs/${params.id}/settings`}
              className="inline-block mt-3 text-xs font-semibold text-ink-muted border border-black/10 px-3 py-1.5 rounded-xl hover:bg-black/5 transition-colors"
            >
              Settings
            </Link>
          )}
        </div>

        {isNewClub ? (
          <>
            {/* New club: plan dinner first */}
            <Link
              href={`/clubs/${params.id}/dinners/new`}
              className="group block bg-slate hover:bg-slate-light rounded-2xl px-6 py-8 transition-all"
            >
              <p className="text-4xl mb-4">🍽️</p>
              <h3 className="font-sans text-2xl font-bold text-white mb-2">
                Plan your first dinner
              </h3>
              <p className="text-white/70 text-sm mb-6">
                Pick some dates, let everyone vote on a restaurant, then lock in the reservation.
              </p>
              <span className="inline-block bg-citrus text-slate font-bold text-sm px-6 py-3 rounded-xl group-hover:bg-citrus/90 transition-colors">
                Let's go →
              </span>
            </Link>

            {/* Invite friends — second priority for new clubs */}
            {canInvite && invite && (
              <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-black/5">
                  <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">Invite friends</h3>
                </div>
                <div className="p-5">
                  <p className="text-sm text-ink-muted mb-3">
                    Anyone with this link can join.
                  </p>
                  <InviteButton token={invite.token} expiresAt={invite.expires_at} clubId={params.id} clubName={club.name} />
                  <EmailInviteForm token={invite.token} />
                </div>
              </section>
            )}

            {/* Wishlist — third */}
            <WishlistSection
              clubId={params.id}
              userId={user.id}
              isOwner={isOwner}
              items={wishlistItems}
              clubCity={(club as any).city ?? null}
            />
          </>
        ) : (
          <>
            {/* Established club: active dinner, then plan CTA, then full content */}

            {/* Active dinners — all in-progress (any stage) */}
            {(() => {
              const activeDinners = (dinners ?? []).filter(
                (d) => d.status !== "completed" && d.status !== "cancelled"
              );
              if (activeDinners.length === 0) return null;
              return (
                <div className="flex flex-col gap-3">
                  {activeDinners.map((d) => (
                    <ActiveDinnerCard
                      key={d.id}
                      dinner={d as any}
                      clubId={params.id}
                      restaurantName={d.winning_restaurant_place_id ? restaurantNameMap[d.winning_restaurant_place_id] ?? null : null}
                    />
                  ))}
                </div>
              );
            })()}

            {/* Plan a dinner CTA */}
            <Link
              href={`/clubs/${params.id}/dinners/new`}
              className="group block bg-slate hover:bg-slate-light rounded-2xl px-6 py-6 transition-all"
            >
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-2xl mb-2">🍽️</p>
                  <p className="font-sans text-lg font-bold text-white">Plan a dinner</p>
                  <p className="text-sm text-white/70 mt-0.5">Propose dates, vote on restaurants, lock it in.</p>
                </div>
                <span className="shrink-0 bg-citrus text-slate font-bold text-sm px-5 py-3 rounded-xl group-hover:bg-citrus/90 transition-colors">
                  Start →
                </span>
              </div>
            </Link>

            {/* Wishlist */}
            <WishlistSection
              clubId={params.id}
              userId={user.id}
              isOwner={isOwner}
              items={wishlistItems}
              clubCity={(club as any).city ?? null}
            />

            {/* Dinners — past only (active shown above) */}
            {(() => {
              const pastDinners = (dinners ?? []).filter(
                (d) => d.status === "completed" || d.status === "cancelled"
              );
              return (
                <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
                  <div className="px-5 py-3 border-b border-black/5 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">
                      Past dinners · {pastDinners.length}
                    </h3>
                    <Link
                      href="/discover"
                      className="border border-black/10 text-ink-muted font-semibold rounded-xl px-4 py-2 hover:text-ink transition-colors text-sm"
                    >
                      Discover
                    </Link>
                  </div>
                  <DinnersList
                    dinners={pastDinners}
                    clubId={params.id}
                    restaurantNameMap={restaurantNameMap}
                    confirmedSeats={confirmedSeats}
                  />
                </section>
              );
            })()}

            {/* Invite Friends */}
            {canInvite && invite && (
              <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
                <div className="px-5 py-3 border-b border-black/5">
                  <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">Invite friends</h3>
                </div>
                <div className="p-5">
                  <p className="text-sm text-ink-muted mb-3">
                    Anyone with this link can join.
                  </p>
                  <InviteButton token={invite.token} expiresAt={invite.expires_at} clubId={params.id} clubName={club.name} />
                  <EmailInviteForm token={invite.token} />
                </div>
              </section>
            )}

            {/* Activity Feed */}
            <ActivityFeed clubId={params.id} />

            {/* Open Seats */}
            {(club as any).open_seats_enabled !== false && (
              <OpenSeatsSection
                clubId={params.id}
                userId={user.id}
                clubCity={(club as any).city ?? null}
                openSeats={openSeats}
              />
            )}
          </>
        )}

        {/* Members — always shown */}
        <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
          <div className="px-5 py-3 border-b border-black/5 flex items-center justify-between">
            <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">
              Members · {members.length}
            </h3>
            {!isOwner && (
              <LeaveClubButton clubId={params.id} memberId={currentMembership.id} />
            )}
          </div>
          <div className="divide-y divide-black/5">
            {members.map((m) => (
              <div key={m.id} className="flex items-center gap-3 px-5 py-4">
                <a href={`/users/${m.users.id}`} className="flex items-center gap-3 min-w-0 hover:opacity-75 transition-opacity shrink-0">
                  <UserAvatar name={m.users.name} email={m.users.email} avatarUrl={m.users.avatar_url} />
                  <p className="font-semibold text-ink truncate">
                    {m.users.name || m.users.email}
                  </p>
                </a>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {m.role === "owner" && (
                      <p className="text-xs text-ink-muted">Owner</p>
                    )}
                    {m.users.beli_username && (
                      <a
                        href={`https://beliapp.co/app/${m.users.beli_username}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-citrus-dark font-semibold hover:underline"
                      >
                        Beli
                      </a>
                    )}
                  </div>
                </div>
                {m.users.id === user.id ? (
                  <span className="text-xs text-ink-muted bg-black/5 px-2 py-1 rounded-full">You</span>
                ) : isOwner && m.users.id !== club.owner_id ? (
                  <div className="flex items-center gap-2">
                    <CoOwnerButton
                      clubId={params.id}
                      targetUserId={m.users.id}
                      currentRole={m.role}
                      memberName={m.users.name || m.users.email.split("@")[0]}
                    />
                    <RemoveMemberButton
                      memberId={m.id}
                      memberName={m.users.name || m.users.email.split("@")[0]}
                    />
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </section>

      </div>
    </main>
  );
}
