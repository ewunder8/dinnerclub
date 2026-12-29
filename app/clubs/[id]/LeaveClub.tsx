"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import Confirm from "@/components/Confirm";
import { textLink } from "@/components/styles";
import { cn } from "@/lib/utils";
import { leaveClub } from "./actions";

export default function LeaveClub({ clubId, clubName }: { clubId: string; clubName: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);

  // Not useSave(): it refreshes this page, which is gone for them once they've left
  const leave = async () => {
    setLeaving(true);
    const { error } = await leaveClub({ clubId }).catch(() => ({ error: "That wasn't saved. Check your connection and try again." }));
    if (error) {
      toast.error(error);
      setLeaving(false);
      return;
    }
    toast.success(`You left ${clubName}.`);
    router.replace("/dashboard");
  };

  if (!asking) return <button type="button" onClick={() => setAsking(true)} className={cn(textLink, "self-start")}>Leave this club</button>;
  return <Confirm question={`Leave ${clubName}? You'll need a new invite to come back.`} yes="Leave" no="Stay" busy={leaving} onYes={leave} onNo={() => setAsking(false)} />;
}
