// What a club is made of: checks what someone typed, and offers names to borrow.
import { CLUB_COLORS, DEFAULT_CLUB_COLOR, type ClubColor } from "@/lib/club-colors";
import { FOOD_EMOJIS } from "@/lib/emojis";

export const DEFAULT_CLUB_EMOJI = "🍜";
export const MAX_CLUB_NAME = 40;
export const MAX_CITY = 50;

export type ClubDetails = { name: string; emoji: string; city: string | null; color: ClubColor };

/** Borrowing a name sets the emoji and color too */
export const CLUB_IDEAS: Pick<ClubDetails, "name" | "emoji" | "color">[] = [
  { name: "Ramen Rats", emoji: "🍜", color: "tomato" },
  { name: "Friday Table", emoji: "🍷", color: "plum" },
  { name: "The Leftovers", emoji: "🥡", color: "gold" },
  { name: "Taco Council", emoji: "🌮", color: "olive" },
];

const tidy = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

/** `emojiNow` is what the club has already, which may be one we don't offer anymore */
export function cleanClubDetails(input: { [K in keyof ClubDetails]?: unknown }, emojiNow: string | null = null):
  | { club: ClubDetails; error?: undefined }
  | { error: string; club?: undefined } {
  const name = tidy(input.name);
  if (!name) return { error: "Give your club a name first." };
  if (name.length > MAX_CLUB_NAME) return { error: `Keep the name to ${MAX_CLUB_NAME} letters.` };
  return {
    club: {
      name,
      emoji: FOOD_EMOJIS.find((emoji) => emoji === input.emoji) ?? emojiNow ?? DEFAULT_CLUB_EMOJI,
      city: tidy(input.city).slice(0, MAX_CITY) || null,
      color: typeof input.color === "string" && Object.hasOwn(CLUB_COLORS, input.color) ? (input.color as ClubColor) : DEFAULT_CLUB_COLOR,
    },
  };
}

/** Did they type this club's name? Asked before deleting it */
export function isClubName(typed: unknown, name: string): boolean {
  const said = tidy(typed).toLowerCase();
  return said !== "" && said === tidy(name).toLowerCase();
}
