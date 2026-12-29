// A one-off dinner before it's saved: checks what the screen sends.
import { bookedTime } from "@/lib/dinner-changes";
import { FOOD_EMOJIS } from "@/lib/emojis";
import { dinnerName } from "@/lib/nights";
import { validTimeZone } from "@/lib/timezone";

export const DEFAULT_DINNER_EMOJI = "🍽️";
export const MAX_DINNER_NAME = 60;

export type OneOffDraft = {
  /** Both can be skipped */
  name: string; emoji: string;
  /** "YYYY-MM-DD" and "19:30", in the host's own time zone */
  night: string; time: string; timeZone: string;
  placeId: string;
};

type Ready = { title: string; emoji: string; target_date: string; timezone: string | null; winning_restaurant_place_id: string };

const text = (value: unknown) => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

export function cleanOneOff(draft: { [K in keyof OneOffDraft]?: unknown }, now: Date): { dinner: Ready; error?: undefined } | { dinner?: undefined; error: string } {
  const night = text(draft.night);
  const timezone = validTimeZone(text(draft.timeZone));
  const at = bookedTime(night, text(draft.time), timezone, now);
  if (!at) return { error: "Pick a time, on a night that hasn't gone by." };
  const placeId = text(draft.placeId);
  if (!placeId) return { error: "Pick a place." };
  return {
    dinner: {
      title: text(draft.name).slice(0, MAX_DINNER_NAME).trim() || dinnerName([night]),
      emoji: FOOD_EMOJIS.find((emoji) => emoji === draft.emoji) ?? DEFAULT_DINNER_EMOJI,
      target_date: at, timezone, winning_restaurant_place_id: placeId,
    },
  };
}
