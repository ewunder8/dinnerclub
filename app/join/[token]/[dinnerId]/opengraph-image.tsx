import { cardPicture, pictureSize } from "@/components/CardPicture";
import { loadDinnerLink } from "@/lib/dinner-link-data";
import { linkCard } from "@/lib/link-card";

export const size = pictureSize;
export const contentType = "image/png";
export const alt = "An invitation card for a dinner";

export default async function Picture({ params }: { params: Promise<{ token: string; dinnerId: string }> }) {
  const { token, dinnerId } = await params;
  const { state, preview } = await loadDinnerLink(token, dinnerId, null);
  if (!preview) return cardPicture({ name: "Dinner is better together" });
  const { intro, when, where } = linkCard(state === "past", preview);
  return cardPicture({ name: preview.clubName, emoji: preview.clubEmoji, color: preview.clubColor, intro, when, where });
}
