"use client";

import { useState } from "react";
import { toast } from "sonner";
import Sheet from "@/components/Sheet";
import { mainButton, plainButton, textLink } from "@/components/styles";
import { copyLink, shareLink } from "@/lib/share-link";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import EmailInviteForm from "./EmailInviteForm";
import { refreshInviteLink } from "./actions";

type Invite = { token: string; worksUntil: string; clubId: string; clubName: string };

const urlOf = (token: string) => `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}/join/${token}`;
const share = ({ token, clubName }: Invite) => shareLink({ title: clubName, text: `Join ${clubName} on dinnerclub!`, url: urlOf(token) });

/** Every way to invite someone: send the link, email one person, or start over with a new link. */
export function InviteSheet({ onClose, ...invite }: Invite & { onClose: () => void }) {
  const { busy, save } = useSave();
  return (
    <Sheet title="Invite friends" onClose={onClose}>
      <p className="text-ink-muted -mt-2">Anyone with the link can join. It works until {invite.worksUntil}.</p>
      <div className="flex flex-col gap-2">
        <button type="button" onClick={() => share(invite)} className={mainButton}>Share the link</button>
        <button type="button" onClick={() => copyLink(urlOf(invite.token))} className={plainButton}>Copy the link</button>
      </div>
      <EmailInviteForm token={invite.token} />
      <div className="border-t border-black/8 pt-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => save(() => refreshInviteLink(invite.clubId), () => toast.success("New link made. The old one no longer works."))}
          className={cn(textLink, "text-left")}
        >
          {busy ? "Making a new link…" : "Turn this link off and make a new one"}
        </button>
      </div>
    </Sheet>
  );
}

/** For a brand new club: send it right away, with the other ways one tap further in. */
export default function InviteFriends(invite: Invite) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => share(invite)} className={plainButton}>Share the link</button>
      <button type="button" onClick={() => setOpen(true)} className={cn(textLink, "self-start")}>Email someone, or copy the link</button>
      {open && <InviteSheet {...invite} onClose={() => setOpen(false)} />}
    </>
  );
}
