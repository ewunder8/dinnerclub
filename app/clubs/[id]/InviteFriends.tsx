"use client";

import { useState } from "react";
import { toast } from "sonner";
import Sheet from "@/components/Sheet";
import { plainButton, textLink } from "@/components/styles";
import { copyToClipboard, shareViaNative } from "@/lib/sharing";
import EmailInviteForm from "./EmailInviteForm";
import { refreshInviteLink } from "./actions";

type Props = { token: string; clubId: string; clubName: string };

/** Share the club's invite, with the less common ways one tap further in. */
export default function InviteFriends({ token: firstToken, clubId, clubName }: Props) {
  const [token, setToken] = useState(firstToken);
  const [open, setOpen] = useState(false);
  const [renewing, setRenewing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = () => `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}/join/${token}`;

  const copy = async () => {
    if (await copyToClipboard(url())) toast.success("Link copied. Paste it in your group chat.");
    else toast.error(`Couldn't copy it. The link is ${url()}`, { duration: 20000 });
  };

  const share = () =>
    // Closing the share menu is a choice, so it doesn't fall back to copying
    typeof navigator.share === "function"
      ? shareViaNative({ title: clubName, text: `Join ${clubName} on dinnerclub!`, url: url() })
      : copy();

  const renew = async () => {
    setRenewing(true);
    setError(null);
    try {
      setToken((await refreshInviteLink(clubId)).token);
      toast.success("New link made. The old one no longer works.");
    } catch {
      setError("Couldn't make a new link. The old one still works. Try again.");
    } finally {
      setRenewing(false);
    }
  };

  return (
    <>
      <button type="button" onClick={share} className={plainButton}>Text it to friends</button>
      <button type="button" onClick={() => setOpen(true)} className={`${textLink} self-start`}>Email someone, or copy the link</button>
      {open && (
        <Sheet title="Invite friends" onClose={() => setOpen(false)}>
          <EmailInviteForm token={token} />
          <div className="border-t border-black/8 pt-2 flex flex-col items-start">
            <button type="button" onClick={copy} className={textLink}>Copy the link</button>
            <button type="button" onClick={renew} disabled={renewing} className={textLink}>
              {renewing ? "Making a new link…" : "Make a new link"}
            </button>
            <p className="text-sm text-ink-muted">Anyone with the link can join. Making a new one turns the old one off.</p>
            {error && <p role="alert" className="text-sm text-red-700 mt-2">{error}</p>}
          </div>
        </Sheet>
      )}
    </>
  );
}
