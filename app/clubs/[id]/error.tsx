"use client";

import { useEffect } from "react";
import Link from "next/link";
import TopBar from "@/components/TopBar";
import { mainButton, textLink } from "@/components/styles";

export default function ClubError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Your club" back="/dashboard" />
      <div className="w-full max-w-md mx-auto px-5 py-16 flex flex-col gap-3 items-center text-center">
        <h2 className="font-sans text-2xl font-extrabold">This didn&apos;t load</h2>
        <p className="text-ink-muted mb-3">Nothing is lost. Check your connection, then try again.</p>
        <button type="button" onClick={reset} className={mainButton}>Try again</button>
        <Link href="/dashboard" className={textLink}>Go to the dashboard</Link>
      </div>
    </main>
  );
}
