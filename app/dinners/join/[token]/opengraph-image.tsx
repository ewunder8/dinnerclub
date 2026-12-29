import { cardPicture, pictureSize } from "@/components/CardPicture";
import { oneOffLinkCard } from "@/lib/one-off-link";
import { loadOneOffLink } from "@/lib/one-off-link-data";

export const size = pictureSize;
export const contentType = "image/png";
export const alt = "An invitation card for a dinner";

export default async function Picture({ params }: { params: Promise<{ token: string }> }) {
  const { state, preview } = await loadOneOffLink((await params).token, null);
  if (!preview) return cardPicture({ name: "Dinner is better together" });
  const { title, hosted, when, where } = oneOffLinkCard(state, preview);
  return cardPicture({ name: title, emoji: preview.emoji, color: "gold", intro: hosted, when, where });
}
