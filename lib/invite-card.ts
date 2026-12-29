import { loadInvitedClub } from "@/lib/club-link-data";
import { loadDinnerLink } from "@/lib/dinner-link-data";
import { linkCard } from "@/lib/link-card";
import { loadOneOffLink } from "@/lib/one-off-link-data";
import { inviteInPath } from "@/lib/sign-in";

export type InviteCard = { intro: string; name: string; emoji: string | null; city: string | null; color: string | null };

/**
 * What to show on the login page for someone who came from an invite. Only what the invite's own
 * page already shows a stranger, so never add to it here. Null when there's no invite, or it has ended.
 */
export async function loadInviteCard(path: string): Promise<InviteCard | null> {
  const invite = inviteInPath(path);
  if (!invite) return null;
  try {
    if (invite.kind === "club") {
      const club = await loadInvitedClub(invite.token);
      return club && { intro: "You're invited to join", name: club.name, emoji: club.emoji, city: club.city, color: club.color };
    }
    if (invite.kind === "dinner") {
      // As a stranger: whoever is logging in isn't anyone yet
      const { state, preview } = await loadDinnerLink(invite.token, invite.dinnerId, null);
      return preview && {
        intro: linkCard(state === "past", preview).intro,
        name: preview.clubName, emoji: preview.clubEmoji, city: preview.clubCity, color: preview.clubColor,
      };
    }
    const { state, preview } = await loadOneOffLink(invite.token, null);
    return state === "ask" && preview
      ? { intro: preview.hostName ? `${preview.hostName} invited you to` : "You're invited to", name: preview.title, emoji: preview.emoji, city: null, color: "gold" }
      : null;
  } catch (error) {
    // Logging in still works without the card
    console.error("Couldn't load the invite for the login page:", error);
    return null;
  }
}
