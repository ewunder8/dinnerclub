"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Links, so each tab has its own address and Back works. */
export default function ClubTabs({ clubId }: { clubId: string }) {
  const path = usePathname();
  const home = `/clubs/${clubId}`;
  return (
    <nav aria-label="Club" className="flex border-b border-black/8">
      {[["Dinners", home], ["Places", `${home}/places`], ["People", `${home}/people`]].map(([name, href]) => {
        const here = path === href;
        return (
          <Link
            key={name}
            href={href}
            scroll={false}
            aria-current={here ? "page" : undefined}
            className={`flex-1 min-h-[52px] flex items-center justify-center font-bold border-b-[3px] transition-colors ${here ? "border-slate text-ink" : "border-transparent text-ink-muted hover:text-ink"}`}
          >
            {name}
          </Link>
        );
      })}
    </nav>
  );
}
