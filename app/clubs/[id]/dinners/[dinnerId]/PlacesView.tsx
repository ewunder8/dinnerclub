"use client";

import { useOptimistic, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardNight } from "@/components/ClubCard";
import PlaceLinks from "@/components/PlaceLinks";
import { mainButton, plainButton, sectionHeading, textLink } from "@/components/styles";
import { leadingPlace, pickHeading, voteLine } from "@/lib/ballot";
import { placeDetails, shortAddress, type Place } from "@/lib/place-text";
import { getUserVote, rankOptions } from "@/lib/poll";
import { shareLink } from "@/lib/share-link";
import { createClient } from "@/lib/supabase/client";
import type { PollOption, RestaurantCache, Vote } from "@/lib/supabase/database.types";
import { getInitials } from "@/lib/utils";
import BeliLinkSheet from "./BeliLinkSheet";
import type { DinnerClub } from "./NightsView";
import { lockRestaurant, removeSuggestion } from "./planning-actions";
import SuggestPlace from "./SuggestPlace";
import { cn } from "@/lib/utils";

export type PlaceOption = PollOption & { restaurant_cache: RestaurantCache; votes: Vote[] };

type Props = {
  dinnerId: string;
  club: DinnerClub;
  hostedBy: string | null;
  /** "Friday, Jan 8" */
  night: string | null;
  /** In the order they were suggested. It stays that way, so places don't jump while people vote */
  options: PlaceOption[];
  members: { id: string; name: string }[];
  userId: string;
  isHost: boolean;
  votingOpen: boolean;
  canSuggest: boolean;
  wishlist: Place[];
  dietaryNeeds: string[];
  shareUrl: string;
  children: ReactNode;
};

const VOTE_NOT_SAVED = "Your vote wasn't saved. Try again.";

/** Once the night is set: suggest places, vote, and the host picks the winner. */
export default function PlacesView({
  dinnerId, club, hostedBy, night, options: savedOptions, members, userId, isHost, votingOpen, canSuggest, wishlist, dietaryNeeds, shareUrl, children,
}: Props) {
  const router = useRouter();
  const [suggesting, setSuggesting] = useState(false);
  const [beliFor, setBeliFor] = useState<RestaurantCache | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, startBusy] = useTransition();
  const [voting, startVoting] = useTransition();

  // Show a vote as soon as it's tapped; the saved result takes over once the page refreshes
  const [options, showMyVote] = useOptimistic(savedOptions, (current, optionId: string | null) =>
    current.map((o) => {
      const votes = o.votes.filter((v) => v.user_id !== userId);
      const myVote: Vote = { id: "pending", option_id: o.id, user_id: userId, dinner_id: dinnerId, created_at: "" };
      return { ...o, votes: o.id === optionId ? [...votes, myVote] : votes };
    })
  );
  const ranked = rankOptions(options, members.length);
  const myOptionId = getUserVote(options, userId)?.id ?? null;
  const myPlaceName = options.find((o) => o.id === myOptionId)?.restaurant_cache.name ?? null;
  const myVoteLine = votingOpen && !picking ? voteLine(myPlaceName, voting) : null;
  const voted = new Set(options.flatMap((o) => o.votes.map((v) => v.user_id))).size;
  const winner = picked ?? leadingPlace(ranked);
  const nameOf = (id: string) => (id === userId ? "You" : members.find((m) => m.id === id)?.name ?? null);

  /** Null when it's saved, otherwise what to say */
  const saveVote = async (optionId: string | null): Promise<string | null> => {
    const supabase = createClient();
    if (optionId) {
      // Checked before the old vote goes, so a place someone just removed doesn't cost them their vote
      const { data: listed, error } = await supabase.from("poll_options").select("id").eq("id", optionId).is("removed_at", null).maybeSingle();
      if (error) return VOTE_NOT_SAVED;
      if (!listed) return "That place was just taken off the list. Pick another.";
    }
    const { error } = await supabase.from("votes").delete().eq("dinner_id", dinnerId).eq("user_id", userId);
    if (error) return VOTE_NOT_SAVED;
    if (!optionId) return null;
    const { error: insertError } = await supabase.from("votes").insert({ option_id: optionId, user_id: userId, dinner_id: dinnerId });
    return insertError ? VOTE_NOT_SAVED : null;
  };

  // Quick taps save one at a time, so the last one wins instead of colliding
  const lastSave = useRef<Promise<string | null>>(Promise.resolve(null));

  const vote = (optionId: string) => {
    const next = optionId === myOptionId ? null : optionId;
    startVoting(async () => {
      showMyVote(next);
      const save = lastSave.current.then(() => saveVote(next)).catch(() => VOTE_NOT_SAVED);
      lastSave.current = save;
      const problem = await save;
      if (problem) toast.error(problem);
      startVoting(() => router.refresh());
    });
  };

  /** Saves, then stays busy until the page shows the result */
  const run = (action: () => Promise<{ error?: string }>, done: string) =>
    startBusy(async () => {
      const { error } = await action().catch(() => ({ error: "That wasn't saved. Check your connection and try again." }));
      if (error) toast.error(error);
      else toast.success(done);
      startBusy(() => router.refresh());
    });

  const winnerName = options.find((o) => o.place_id === winner)?.restaurant_cache.name;
  const heading = picking ? pickHeading(ranked, voted, members.length) : options.length === 0 ? "Nobody's suggested a place yet" : "Where should we eat?";
  const status = picking
    ? winner ? "Tap another place to change the winner." : "Tap the place you want."
    : options.length === 0 ? (canSuggest ? "Go first. Everyone votes on the list." : "The host adds the places for this one.")
    : !votingOpen ? "Voting has closed."
    : `${voted} of ${members.length} have voted. ${myOptionId ? "Tap another place to move your vote." : "Tap a place to vote for it."}`;

  return (
    <>
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
        <ClubCard name={club.name} emoji={club.emoji} city={hostedBy ?? club.city} color={club.color} seal={night ? "The night is set" : undefined}>
          {night && <CardNight color={club.color} when={night} />}
        </ClubCard>

        <section className="flex flex-col gap-3 pt-2">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <h2 aria-live="polite" className={sectionHeading}>{heading}</h2>
              {!picking && canSuggest && options.length > 0 && (
                <button type="button" onClick={() => setSuggesting(true)} className={textLink}>Suggest a place</button>
              )}
            </div>
            <p aria-live="polite" className="text-[15px] text-ink-muted">{status}</p>
          </div>

          {dietaryNeeds.length > 0 && (
            <p className="rounded-xl bg-snow px-4 py-3 text-[15px]"><span className="font-bold">Keep in mind:</span> {dietaryNeeds.join(", ")}</p>
          )}

          {options.length === 0 && canSuggest && (
            <button type="button" onClick={() => setSuggesting(true)} className={isHost ? mainButton : plainButton}>Suggest a place</button>
          )}

          {(picking ? ranked : options).map((option) => {
            const place = option.restaurant_cache;
            const on = picking ? place.place_id === winner : option.id === myOptionId;
            const suggester = nameOf(option.suggested_by);
            const voters = option.votes.map((v) => nameOf(v.user_id)).filter((name) => name !== null);
            const canRemove = !picking && option.votes.length === 0 && (isHost || option.suggested_by === userId);
            return (
              <article key={option.id} className={`rounded-2xl overflow-hidden ${on ? "border-2 border-slate bg-snow" : "border border-ink-faint/50 bg-white m-px"}`}>
                <button
                  type="button"
                  aria-pressed={on}
                  disabled={!picking && !votingOpen}
                  onClick={() => (picking ? setPicked(place.place_id) : vote(option.id))}
                  className="w-full p-4 pb-2 flex flex-col gap-1 text-left enabled:hover:bg-snow transition-colors"
                >
                  <span className="w-full flex items-baseline justify-between gap-3">
                    <span className="min-w-0 flex items-baseline gap-2 font-bold text-[17px]">
                      {on && <Check aria-hidden="true" className="self-start shrink-0 w-5 h-5 mt-[3px] rounded-full bg-slate p-[3px] text-white" strokeWidth={4} />}
                      <span className="min-w-0 [overflow-wrap:anywhere]">{place.name}</span>
                    </span>
                    <span className="shrink-0 text-[15px] font-semibold">{option.votes.length === 1 ? "1 vote" : `${option.votes.length} votes`}</span>
                  </span>
                  <span className="text-[15px] text-ink-muted">{placeDetails(place)}</span>
                  <span className="text-[15px] text-ink-muted [overflow-wrap:anywhere]">{shortAddress(place.address)}</span>
                  {(suggester || option.note) && (
                    <span className="text-[15px] [overflow-wrap:anywhere]">
                      {suggester ? `${suggester} suggested it${option.note ? `: “${option.note}”` : "."}` : `“${option.note}”`}
                    </span>
                  )}
                  {(voters.length > 0 || on) && (
                    <span className="w-full flex items-center justify-between gap-3 pt-1.5">
                      <span role="img" aria-label={voters.length > 0 ? `Voted: ${voters.join(", ")}` : "No votes"} className="flex flex-wrap gap-1">
                        {voters.map((name, i) => (
                          <span key={i} className="w-7 h-7 rounded-full bg-slate text-white text-[11px] font-bold flex items-center justify-center">
                            {name === "You" ? "You" : getInitials(name)}
                          </span>
                        ))}
                      </span>
                      {on && <span className="shrink-0 text-[15px] font-bold">{picking ? "The winner" : "Your vote"}</span>}
                    </span>
                  )}
                </button>
                <div className="px-4 pb-2 flex flex-wrap gap-x-5">
                  <PlaceLinks place={place} />
                  {!picking && (
                    <button type="button" onClick={() => setBeliFor(place)} aria-label={`${place.beli_url ? "Change the" : "Add a"} Beli link for ${place.name}`} className={cn(textLink, "text-[15px] font-normal text-ink-muted")}>
                      {place.beli_url ? "Change Beli link" : "Add a Beli link"}
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => removeSuggestion({ dinnerId, optionId: option.id }), `${place.name} is off the list.`)}
                      aria-label={`Remove ${place.name}`}
                      className={cn(textLink, "text-[15px] font-normal text-ink-muted")}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            );
          })}

          {picking && <button type="button" onClick={() => { setPicking(false); setPicked(null); }} className={`${textLink} self-start`}>Keep voting</button>}
        </section>

        {!picking && (
          <button type="button" onClick={() => shareLink({ title: club.name, text: "Where should we eat? Come vote.", url: shareUrl })} className={`${textLink} self-start`}>
            Share this dinner
          </button>
        )}

        {children}
      </div>

      {suggesting && (
        <SuggestPlace dinnerId={dinnerId} city={club.city} wishlist={wishlist} listed={options.map((o) => o.place_id)} onClose={() => setSuggesting(false)} />
      )}
      {beliFor && <BeliLinkSheet place={beliFor} onClose={() => setBeliFor(null)} />}

      {/* Always on the page, so a screen reader hears it change */}
      <p aria-live="polite" className="sr-only">{myVoteLine}</p>

      {((isHost && options.length > 0) || myVoteLine) && (
        <BottomBar>
          {myVoteLine && (
            <p aria-hidden="true" className="pb-1 flex items-start justify-center gap-2 text-[15px] font-bold">
              {!voting && <Check className="shrink-0 w-4 h-4 mt-[3px]" strokeWidth={3.2} />}
              <span className="min-w-0 [overflow-wrap:anywhere]">{myVoteLine}</span>
            </p>
          )}
          {!isHost ? (
            <button type="button" disabled={voting} onClick={() => router.push("/dashboard")} className={mainButton}>Done</button>
          ) : picking ? (
            <button
              type="button"
              disabled={!winner || busy}
              onClick={() => winner && run(() => lockRestaurant({ dinnerId, placeId: winner }), `${winnerName} it is.`)}
              className={`${mainButton} [overflow-wrap:anywhere]`}
            >
              {busy ? "Saving…" : winnerName ? `Go with ${winnerName}` : "Choose a winner"}
            </button>
          ) : (
            <button type="button" onClick={() => setPicking(true)} className={mainButton}>Pick the winner</button>
          )}
        </BottomBar>
      )}
    </>
  );
}
