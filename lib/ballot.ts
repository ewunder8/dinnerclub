// What a host sees when picking the winner. Vote counting itself is in lib/poll.ts.
import type { RankedOption } from "@/lib/poll";

type Ranked = Pick<RankedOption, "place_id" | "vote_count">[];

/** Most votes first, as rankOptions() returns them */
const isTied = (ranked: Ranked) => ranked.length > 1 && ranked[0].vote_count === ranked[1].vote_count;
const hasVotes = (ranked: Ranked) => (ranked[0]?.vote_count ?? 0) > 0;

/** The place chosen for the host to begin with. Nothing on a tie or without votes: that's their call */
export function leadingPlace(ranked: Ranked): string | null {
  return hasVotes(ranked) && !isTied(ranked) ? ranked[0].place_id : null;
}

export function pickHeading(ranked: Ranked, voted: number, total: number): string {
  if (!hasVotes(ranked)) return "Nobody has voted yet.";
  if (isTied(ranked)) return "It's a tie. Your call.";
  return voted < total ? `${voted} of ${total} have voted` : "Everyone voted.";
}

/** What a voter reads once they've tapped a place */
export function voteLine(placeName: string | null, saving: boolean): string | null {
  if (!placeName) return null;
  return saving ? "Saving your vote…" : `Your vote for ${placeName} is saved`;
}
