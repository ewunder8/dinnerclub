"use client";

import { plainButton } from "@/components/styles";
import { copyLink, shareLink } from "@/lib/share-link";

export default function SendInvite({ title, url }: { title: string; url: string }) {
  return (
    <section className="land flex flex-col gap-3">
      <p className="text-ink-muted">Anyone with the link can answer. You&apos;ll see their names on the dinner&apos;s page.</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => shareLink({ title, text: `You're invited: ${title}. Are you coming?`, url })} className={plainButton}>Text it</button>
        <button type="button" onClick={() => copyLink(url)} className={plainButton}>Copy the link</button>
      </div>
    </section>
  );
}
