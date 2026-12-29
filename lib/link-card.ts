import type { DinnerPreview } from "@/lib/dinner-link-data";
import { formatNight, listWith, maybePlaces } from "@/lib/nights";
import { formatInZone } from "@/lib/timezone";

export type LinkCard = { title: string; description: string; intro: string; when: string | null; where: string | null };

/** What a shared dinner link says, on its page and in the group chat. Only what's decided or on offer. */
export function linkCard(past: boolean, preview: DinnerPreview): LinkCard {
  const { clubName, hostName, nights, lockedNight, places, placeDecided } = preview;
  if (past) {
    return { ...joinCard(clubName), intro: "You've been invited to join", when: null, where: null };
  }

  const intro = hostName ? `${hostName} is planning a dinner` : "You're invited to a dinner";
  const winner = placeDecided && places[0] ? places[0].name : null;
  const when = lockedNight
    ? formatInZone(lockedNight.at, lockedNight.timeZone, { weekday: "long", month: "short", day: "numeric" })
    : nights.length > 0 ? listWith("or", nights.map((night) => formatNight(night, "short"))) : null;

  return {
    title: `Dinner with ${clubName}`,
    description: !lockedNight ? `${intro}. Can you make it?` : winner ? `${when} at ${winner}.` : `${when}. Come help pick the place.`,
    intro,
    when,
    where: when && (winner ?? maybePlaces(places.map((place) => place.name))),
  };
}

/** The same for an invite to the club itself */
export function joinCard(clubName: string): { title: string; description: string } {
  return { title: `Join ${clubName}`, description: "Pick a night, vote on a place, and go eat." };
}
