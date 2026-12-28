"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { markCompleted } from "./actions";
import { toast } from "sonner";

export default function MarkCompletedButton({ dinnerId }: { dinnerId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleComplete = async () => {
    if (!confirm("Mark this dinner as completed? This will open the ratings window for 7 days.")) return;
    setLoading(true);
    try {
      await markCompleted({ dinnerId });
      router.refresh();
    } catch {
      toast.error("Couldn't mark this dinner as completed. Try again.");
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleComplete}
      disabled={loading}
      className="text-xs font-semibold text-ink-muted border border-black/10 px-4 py-2 rounded-xl hover:border-green-300 hover:text-green-600 transition-colors disabled:opacity-40"
    >
      {loading ? "Saving…" : "Mark as completed"}
    </button>
  );
}
