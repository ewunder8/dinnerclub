// What a club has done so far: its own numbers, who came, and what happened lately.
// It only takes data and returns words, so tests/club-history.test.mjs can cover it.
import { timeAgo } from "@/lib/dashboard";
import { listWith } from "@/lib/nights";
import { scoreText } from "@/lib/ratings";

/** A club gets its own numbers after this many finished dinners */
export const DINNERS_FOR_FACTS = 3;
/** With more people tied than this, it isn't about anyone */
const MOST_TIED = 3;

export type FinishedDinner = {
  id: string;
  /** null when nobody rated it */
  average: number | null;
  cuisine: string | null;
  /** Who suggested the place that won */
  pickedBy: string | null;
  going: string[];
  voters: string[];
};
/** First names by id. Anyone who isn't in it isn't named */
export type Names = Record<string, string>;
export type Fact = { strong: string; rest: string };

/** Whoever has the most, and how many. You come first */
function most(ids: string[], names: Names, userId: string): { who: string[]; count: number } | null {
  const counts = new Map<string, number>();
  for (const id of ids) if (names[id]) counts.set(id, (counts.get(id) ?? 0) + 1);
  const count = Math.max(0, ...counts.values());
  const who = [...counts].filter(([, n]) => n === count).map(([id]) => id).sort((a, b) => Number(b === userId) - Number(a === userId));
  return who.length === 0 || who.length > MOST_TIED ? null : { who, count };
}

export function clubFacts({ dinners, names, userId }: { dinners: FinishedDinner[]; names: Names; userId: string }): {
  /** Dinners to go before there are any facts */
  left: number;
  facts: Fact[];
  cuisines: { name: string; count: number }[];
} {
  const total = dinners.length;
  if (total < DINNERS_FOR_FACTS) return { left: DINNERS_FOR_FACTS - total, facts: [], cuisines: [] };

  const facts: Fact[] = [];
  const add = (found: { who: string[]; count: number } | null, say: (one: boolean, mine: boolean, count: number) => string | null) => {
    if (!found) return;
    const rest = say(found.who.length === 1 && found.who[0] !== userId, found.who.length === 1 && found.who[0] === userId, found.count);
    if (rest) facts.push({ strong: listWith("and", found.who.map((id) => (id === userId ? "You" : names[id]))), rest });
  };

  add(most(dinners.flatMap((d) => d.going), names, userId), (one, _mine, count) =>
    count === total ? `${one ? "has" : "have"} never missed one: ${count} of ${total} dinners.` : `${one ? "comes" : "come"} most: ${count} of ${total} dinners.`);

  const picks = dinners.flatMap((d) => d.pickedBy ?? []);
  add(most(picks, names, userId), (one, mine, count) => {
    if (count < 2) return null;
    if (!one && !mine) return `have the best taste, with ${count} winning picks each.`;
    return `${one ? "has" : "have"} the best taste. ${count} of the ${picks.length} places were ${mine ? "yours" : "theirs"}.`;
  });

  add(most(dinners.flatMap((d) => d.voters), names, userId), (one, _mine, count) => `${one ? "votes" : "vote"} most: ${count} of ${total} dinners.`);

  const scores = dinners.flatMap((d) => d.average ?? []);
  if (scores.length > 0) facts.push({ strong: scoreText(scores.reduce((sum, s) => sum + s, 0) / scores.length), rest: "is your average rating." });

  const cuisines = new Map<string, number>();
  for (const { cuisine } of dinners) if (cuisine) cuisines.set(cuisine, (cuisines.get(cuisine) ?? 0) + 1);
  return { left: 0, facts, cuisines: [...cuisines].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count).slice(0, 5) };
}

/** "You, Maya and 2 others", or null when nobody said they were coming */
export function whoCame(going: string[], names: Names, userId: string): string | null {
  if (going.length === 0) return null;
  if (going.length === 1 && going[0] === userId) return "Just you";
  const named = [...(going.includes(userId) ? ["You"] : []), ...going.filter((id) => id !== userId && names[id]).map((id) => names[id])];
  if (named.length === going.length && named.length <= 3) return listWith("and", named);
  const shown = named.slice(0, 2);
  const others = going.length - shown.length;
  if (shown.length === 0) return `${others} ${others === 1 ? "person" : "people"}`;
  return listWith("and", [...shown, `${others} ${others === 1 ? "other" : "others"}`]);
}

type Event = { at: string };

/** The last three things that happened. Only things whose real date is known */
export function lately({ now, joined, planned, eaten, saved }: {
  now: Date;
  joined: (Event & { name: string })[];
  planned: (Event & { name: string })[];
  eaten: (Event & { place: string })[];
  saved: (Event & { name: string; place: string })[];
}): { what: string; when: string }[] {
  return [
    ...joined.map(({ at, name }) => ({ at, what: `${name} joined` })),
    ...planned.map(({ at, name }) => ({ at, what: `${name} started planning a dinner` })),
    ...eaten.map(({ at, place }) => ({ at, what: `Dinner at ${place}` })),
    ...saved.map(({ at, name, place }) => ({ at, what: `${name} saved ${place}` })),
  ]
    .filter(({ at }) => new Date(at) <= now)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 3)
    .map(({ at, what }) => ({ what, when: timeAgo(at, now) }));
}
