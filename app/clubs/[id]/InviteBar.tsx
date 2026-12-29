"use client";

import { useState, type ComponentProps } from "react";
import BottomBar from "@/components/BottomBar";
import { mainButton } from "@/components/styles";
import { InviteSheet } from "./InviteFriends";

/** The People tab's main button. */
export default function InviteBar(invite: Omit<ComponentProps<typeof InviteSheet>, "onClose">) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <BottomBar>
        <button type="button" onClick={() => setOpen(true)} className={mainButton}>Invite friends</button>
      </BottomBar>
      {open && <InviteSheet {...invite} onClose={() => setOpen(false)} />}
    </>
  );
}
