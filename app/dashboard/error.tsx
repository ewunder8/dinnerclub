"use client";

import { useEffect } from "react";
import MessagePage from "@/components/MessagePage";
import { mainButton } from "@/components/styles";

export default function DashboardError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <MessagePage title="Your dinners didn't load" message="Nothing is lost. Check your connection, then try again.">
      <button type="button" onClick={reset} className={mainButton}>Try again</button>
    </MessagePage>
  );
}
