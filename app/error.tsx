"use client";

import { useEffect } from "react";
import MessagePage from "@/components/MessagePage";
import { mainButton, textLink } from "@/components/styles";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <MessagePage title="This didn't load" message="Nothing is lost. Check your connection, then try again.">
      <button type="button" onClick={reset} className={mainButton}>Try again</button>
      <a href="/dashboard" className={textLink}>Go to the dashboard</a>
    </MessagePage>
  );
}
