"use client";

import { useState } from "react";
import Link from "next/link";
import Confirm from "@/components/Confirm";
import Sheet from "@/components/Sheet";
import UserAvatar from "@/components/UserAvatar";
import { plainButton, rowButton, textLink } from "@/components/styles";
import type { Member } from "@/lib/club-page";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";
import { removeMember, setOwner } from "./actions";

export default function Members({ clubId, members, userId, canEdit }: { clubId: string; members: Member[]; userId: string; canEdit: boolean }) {
  const [editing, setEditing] = useState<string | null>(null);
  const member = members.find((m) => m.userId === editing);

  return (
    <section aria-label="Members">
      <ul>
        {members.map((m) => {
          const me = m.userId === userId;
          const about = [m.isOwner && "Owner", m.diet, m.beli && `Beli: ${m.beli}`].filter(Boolean).join(". ");
          return (
            <li key={m.userId} className="flex items-center gap-3 border-b border-black/8">
              <Link href={me ? "/profile" : `/users/${m.userId}`} className="flex-1 min-w-0 min-h-[68px] py-2.5 flex items-center gap-3.5 hover:bg-snow transition-colors">
                <UserAvatar name={m.name} avatarUrl={m.avatarUrl} />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <span className="block font-bold">{m.name}{me && " (you)"}</span>
                  {about && <span className="block text-[15px] text-ink-muted">{about}</span>}
                </span>
              </Link>
              {canEdit && !me && !m.isMainOwner && (
                <button type="button" onClick={() => setEditing(m.userId)} aria-label={`Edit ${m.name}`} className={cn(rowButton, "min-h-[44px] hover:bg-snow transition-colors")}>Edit</button>
              )}
            </li>
          );
        })}
      </ul>
      {member && <EditMember clubId={clubId} member={member} onClose={() => setEditing(null)} />}
    </section>
  );
}

function EditMember({ clubId, member, onClose }: { clubId: string; member: Member; onClose: () => void }) {
  const [asking, setAsking] = useState(false);
  const { busy, save } = useSave();
  const who = { clubId, userId: member.userId };

  return (
    <Sheet title={member.name} onClose={onClose}>
      <button
        type="button"
        disabled={busy}
        onClick={() => save(() => setOwner({ ...who, owner: !member.isOwner }), onClose)}
        className={plainButton}
      >
        {member.isOwner ? "Make them a member again" : "Make them an owner too"}
      </button>
      <p className="text-[15px] text-ink-muted -mt-1">Owners can change the club, cancel dinners and remove people.</p>
      {asking ? (
        <Confirm
          question={`Remove ${member.name} from the club? They'll need a new invite to come back.`}
          yes="Remove them"
          no="Keep them"
          busy={busy}
          onYes={() => save(() => removeMember(who), onClose)}
          onNo={() => setAsking(false)}
        />
      ) : (
        <button type="button" disabled={busy} onClick={() => setAsking(true)} className={cn(textLink, "self-start text-red-700 hover:text-red-700")}>Remove from the club</button>
      )}
    </Sheet>
  );
}
