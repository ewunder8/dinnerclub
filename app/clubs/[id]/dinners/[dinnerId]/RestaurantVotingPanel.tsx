"use client";

import { startTransition, useOptimistic, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { lockRestaurant } from "./actions";
import PollOptionCard from "./PollOptionCard";
import SuggestRestaurant from "./SuggestRestaurant";
import RefreshButton from "./RefreshButton";
import { createClient } from "@/lib/supabase/client";
import { getUserVote, rankOptions } from "@/lib/poll";
import type { PollOption, PollState, RestaurantCache, Vote } from "@/lib/supabase/database.types";

type WishlistItem = {
  place_id: string;
  name: string;
  address: string | null;
};

type Option = PollOption & { restaurant_cache: RestaurantCache; votes: Vote[] };

type Props = {
  dinnerId: string;
  clubId: string;
  options: Option[];
  pollState: PollState;
  userId: string;
  isCreator: boolean;
  canSuggest: boolean;
  showRemove: boolean;
  wishlist: WishlistItem[];
  clubCity: string | null;
  memberCount: number;
};

export default function RestaurantVotingPanel({
  dinnerId,
  clubId,
  options: savedOptions,
  pollState,
  userId,
  isCreator,
  canSuggest,
  showRemove,
  wishlist,
  clubCity,
  memberCount,
}: Props) {
  const router = useRouter();

  // Show a vote as soon as it's pressed; the saved result takes over once the page refreshes
  const [options, showMyVote] = useOptimistic(savedOptions, (current, optionId: string | null) =>
    current.map((o) => {
      const votes = o.votes.filter((v) => v.user_id !== userId);
      const myVote: Vote = { id: "pending", option_id: o.id, user_id: userId, dinner_id: dinnerId, created_at: "" };
      return { ...o, votes: o.id === optionId ? [...votes, myVote] : votes };
    })
  );
  const ranked = rankOptions(options, memberCount);
  const myVoteOptionId = getUserVote(ranked, userId)?.id ?? null;
  const voterCount = new Set(ranked.flatMap((o) => o.votes.map((v) => v.user_id))).size;

  const saveVote = async (optionId: string | null): Promise<boolean> => {
    const supabase = createClient();
    const { error: deleteError } = await supabase
      .from("votes")
      .delete()
      .eq("dinner_id", dinnerId)
      .eq("user_id", userId);
    if (deleteError) return false;
    if (!optionId) return true;

    const { error: insertError } = await supabase
      .from("votes")
      .insert({ option_id: optionId, user_id: userId, dinner_id: dinnerId });
    return !insertError;
  };

  // Quick presses save one at a time, so the last one wins instead of colliding
  const lastSave = useRef<Promise<boolean>>(Promise.resolve(true));

  const handleVote = (optionId: string) => {
    const nextOptionId = optionId === myVoteOptionId ? null : optionId;
    startTransition(async () => {
      showMyVote(nextOptionId);
      const save = lastSave.current.then(() => saveVote(nextOptionId)).catch(() => false);
      lastSave.current = save;
      if (!(await save)) toast.error("Failed to vote. Try again.");
      startTransition(() => router.refresh());
    });
  };

  const handleLockRestaurant = async (placeId: string) => {
    const result = await lockRestaurant({ dinnerId, clubId, placeId });
    if (result.error) {
      toast.error(result.error);
    } else {
      toast.success("Restaurant picked!");
      router.refresh();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <p className="text-sm text-ink-muted">
        <span className="font-semibold text-ink">{voterCount}</span> of {memberCount} voted
      </p>

      {/* Options list */}
      <section>
        {ranked.length === 0 ? (
          <div className="border-2 border-dashed border-slate/20 rounded-2xl p-10 text-center">
            <p className="text-3xl mb-3">🍽️</p>
            <p className="font-semibold text-ink mb-1">No suggestions yet</p>
            <p className="text-ink-muted text-sm">
              {canSuggest
                ? "Search below to add the first restaurant."
                : "Waiting for the organizer to seed some options."}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {ranked.map((opt) => (
              <PollOptionCard
                key={opt.id}
                option={opt}
                pollState={pollState}
                myVoteOptionId={myVoteOptionId}
                userId={userId}
                isOwner={isCreator}
                dinnerId={dinnerId}
                // Nobody has backed it yet, so whoever added it (or the host) can take it back
                showRemove={showRemove || (canSuggest && opt.vote_count === 0 && (isCreator || opt.suggested_by === userId))}
                onVote={handleVote}
                onLockRestaurant={isCreator ? handleLockRestaurant : undefined}
              />
            ))}
          </div>
        )}
      </section>

      {/* Suggest a restaurant */}
      {canSuggest && (
        <section>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-sm text-ink-muted uppercase tracking-wide">
              Suggest a restaurant
            </h3>
            <RefreshButton />
          </div>
          <SuggestRestaurant dinnerId={dinnerId} wishlist={wishlist} clubCity={clubCity} />
        </section>
      )}
    </div>
  );
}
