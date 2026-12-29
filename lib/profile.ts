// Pure rules for people's profiles: what may be saved, and what a profile says.
import { FOOD_EMOJIS } from "@/lib/emojis";
import { extractCuisineFromTypes, formatPriceLevel } from "@/lib/place-text";

export const MAX_NAME = 80;
export const MAX_CITY = 60;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

export const FOOD_NEEDS = [
  "Vegetarian", "Vegan", "Pescatarian", "Gluten-free", "Dairy-free", "Nut allergy", "Shellfish allergy", "Halal", "Kosher", "No pork", "No beef",
] as const;

export type ProfileFields = { name: string; city: string; beli: string; needs: string[]; showNeeds: boolean; avatarUrl: string | null };

export const tidy = (value: unknown, max: number) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, max).trim() : "");

/** Their Beli name, typed or pasted as a link */
export function beliName(text: unknown): string {
  const typed = typeof text === "string" ? text : "";
  const pasted = typed.match(/beliapp\.co\/(?:app\/)?([^/?#\s]+)/i);
  return (pasted?.[1] ?? typed).replace(/[^a-zA-Z0-9_.-]/g, "").slice(0, 60);
}

export const beliProfileUrl = (name: string) => `https://beliapp.co/app/${encodeURIComponent(name)}`;

/** An emoji from our list, a photo from their own folder, or none. Anything else keeps the face they had. */
export function cleanFace(face: unknown, now: { avatarUrl: string | null; photoFolder: string }): string | null {
  if (face === null || face === "") return null;
  if (typeof face !== "string") return now.avatarUrl;
  return (FOOD_EMOJIS as readonly string[]).includes(face) || face.startsWith(now.photoFolder) ? face : now.avatarUrl;
}

/** The columns to save, or what's wrong */
export function cleanProfile(input: { [K in keyof ProfileFields]?: unknown }, now: { avatarUrl: string | null; photoFolder: string }) {
  const name = tidy(input.name, MAX_NAME);
  if (!name) return { error: "Your card needs a name." };
  const needs = Array.isArray(input.needs) ? input.needs : [];
  return {
    profile: {
      name,
      city: tidy(input.city, MAX_CITY) || null,
      beli_username: beliName(input.beli) || null,
      dietary_restrictions: FOOD_NEEDS.filter((need) => needs.includes(need)) as string[],
      dietary_public: input.showNeeds === true,
      avatar_url: cleanFace(input.avatarUrl, now),
    },
  };
}

const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

type Been = {
  /** Your own profile */
  mine: boolean;
  /** Their first name */
  name: string;
  /** Finished dinners they came to. For a friend: only in clubs you share */
  clubDinners: number;
  oneOffs: number;
  /** For you: the clubs those dinners were with. For a friend: the clubs you share */
  clubs: number;
  /** Dinners you both came to, one-offs too */
  together: number;
};

export function dinnerSentence({ mine, name, clubDinners, oneOffs, clubs, together }: Been): string {
  if (!mine) {
    const both = together > 0 ? `You've had ${count(together, "dinner")} together.` : "You haven't had dinner together yet.";
    return clubDinners > together ? `${both} ${name} has been to ${clubDinners} with the ${clubs === 1 ? "club" : "clubs"} you share.` : both;
  }
  if (clubDinners === 0) return oneOffs === 0 ? "Your first dinner will show up here." : `You've been to ${count(oneOffs, "one-off dinner")}.`;
  return `You've been to ${count(clubDinners, "dinner")} with ${count(clubs, "club")}${oneOffs > 0 ? `, and ${count(oneOffs, "one-off")}` : ""}.`;
}

export type Rated = { placeId: string; name: string; score: number; at: string };

const FAVORITE_SCORE = 4;
const MOST_FAVORITES = 4;

/** Places they gave 4 or 5 stars, going by their latest rating of each */
export function favorites(ratings: Rated[]): Rated[] {
  const latest = new Map<string, Rated>();
  for (const rating of [...ratings].sort((a, b) => a.at.localeCompare(b.at))) latest.set(rating.placeId, rating);
  return [...latest.values()]
    .filter(({ score }) => score >= FAVORITE_SCORE)
    .sort((a, b) => b.score - a.score || b.at.localeCompare(a.at))
    .slice(0, MOST_FAVORITES);
}

/** "Mexican", "Pizza", "Usually $$", from the places they voted for and suggested */
export function usualPicks(places: { types: string[] | null; price_level: number | null }[]): string[] {
  const kinds = new Map<string, number>();
  for (const { types } of places) {
    const kind = extractCuisineFromTypes(types);
    if (kind) kinds.set(kind, (kinds.get(kind) ?? 0) + 1);
  }
  const prices = places.flatMap(({ price_level }) => price_level || []);
  const price = prices.length > 0 ? formatPriceLevel(Math.round(prices.reduce((sum, p) => sum + p, 0) / prices.length)) : "";
  return [...[...kinds].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([kind]) => kind), ...(price ? [`Usually ${price}`] : [])];
}

/** The furthest setup question someone can be on, given what they've answered */
export const setupStep = ({ name, city }: { name: string; city: string }) => (!name.trim() ? 1 : !city.trim() ? 2 : 3);

/** The columns a new person's card saves, or what's missing */
export function cleanSetup(input: { name?: unknown; city?: unknown; face?: unknown }, { googlePhoto, photoFolder }: { googlePhoto: string | null; photoFolder: string }) {
  const name = tidy(input.name, MAX_NAME);
  const city = tidy(input.city, MAX_CITY);
  if (!name) return { error: "Your card needs a name." };
  if (!city) return { error: "Your card needs a city." };
  return { profile: { name, city, avatar_url: cleanFace(input.face, { avatarUrl: googlePhoto, photoFolder }) } };
}
