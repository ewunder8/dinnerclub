import { cardPicture, pictureSize } from "@/components/CardPicture";
import { loadInvitedClub } from "@/lib/club-link-data";

export const size = pictureSize;
export const contentType = "image/png";
export const alt = "An invitation card from a dinner club";

export default async function Picture({ params }: { params: Promise<{ token: string }> }) {
  const club = await loadInvitedClub((await params).token);
  return cardPicture(club ? { ...club, intro: "You're invited to join" } : { name: "Dinner is better together" });
}
