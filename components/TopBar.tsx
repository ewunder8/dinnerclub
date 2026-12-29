import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const circle = "inline-flex items-center justify-center w-11 h-11 rounded-full border border-white/30 text-white hover:bg-white/10 transition-colors";

/** The navy bar on top of a screen. `back` is an address, or what to do for a step within the same screen. */
export default function TopBar({ title, back, children }: { title: string; back?: string | (() => void); children?: ReactNode }) {
  const arrow = <ArrowLeft aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={2.2} />;
  return (
    <nav className="bg-slate text-white px-3 min-h-[64px] flex items-center gap-2">
      <div className="min-w-[44px] flex-1 flex">
        {typeof back === "string" && <Link href={back} aria-label="Back" className={circle}>{arrow}</Link>}
        {typeof back === "function" && <button type="button" onClick={back} aria-label="Back" className={circle}>{arrow}</button>}
      </div>
      <h1 className="min-w-0 py-2 font-sans font-bold text-[17px] leading-tight text-center [overflow-wrap:anywhere]">{title}</h1>
      <div className="min-w-[44px] flex-1 flex justify-end">{children}</div>
    </nav>
  );
}
