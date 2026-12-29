"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { copyToClipboard, shareViaNative } from "@/lib/sharing";
import { refreshInviteLink } from "./actions";

export default function InviteButton({
  token: initialToken,
  expiresAt: initialExpiresAt,
  clubId,
  clubName,
}: {
  token: string;
  expiresAt: string;
  clubId: string;
  clubName: string;
}) {
  const [token, setToken] = useState(initialToken);
  const [expiresAt, setExpiresAt] = useState(initialExpiresAt);
  const [refreshing, setRefreshing] = useState(false);
  // Only known in the browser, so it's checked after the first render
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://dinnerclub.app";
  const inviteUrl = `${appUrl}/join/${token}`;

  const handleCopy = async () => {
    if (!(await copyToClipboard(inviteUrl))) {
      toast.error("Couldn't copy the link");
      return;
    }
    const expiryDate = new Date(expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric" });
    toast.success("Link copied!", { description: `Valid until ${expiryDate}` });
  };

  const handleShare = () =>
    shareViaNative({ title: clubName, text: `Join ${clubName} on dinnerclub!`, url: inviteUrl });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const fresh = await refreshInviteLink(clubId);
      setToken(fresh.token);
      setExpiresAt(fresh.expires_at);
      toast.success("New link generated", { description: "The previous link will no longer work." });
    } catch {
      toast.error("Failed to refresh link");
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 bg-white border border-black/10 rounded-xl p-3">
        <p className="flex-1 text-sm text-ink-muted truncate font-mono">
          /join/{token}
        </p>
        <button
          onClick={handleCopy}
          className="shrink-0 bg-slate text-white text-sm font-bold px-4 py-2 rounded-lg hover:bg-slate-light transition-colors"
        >
          Copy link
        </button>
      </div>
      {canShare && (
        <button
          onClick={handleShare}
          className="w-full bg-slate text-white text-sm font-bold py-3 rounded-xl hover:bg-slate-light transition-colors"
        >
          Share invite
        </button>
      )}
      <button
        onClick={handleRefresh}
        disabled={refreshing}
        className="text-xs text-ink-muted hover:text-ink transition-colors self-start disabled:opacity-40"
      >
        {refreshing ? "Refreshing…" : "↺ Refresh link"}
      </button>
    </div>
  );
}
