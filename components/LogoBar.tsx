import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const circle = "inline-flex items-center justify-center w-11 h-11 rounded-full border border-white/30 hover:bg-white/10 transition-colors";

/** The navy bar with the logo, for pages people open before they've signed in. `back` works like TopBar's. */
export default function LogoBar({ back }: { back?: string | (() => void) }) {
  const arrow = <ArrowLeft aria-hidden="true" className="w-[18px] h-[18px]" strokeWidth={2.2} />;
  return (
    <header className="bg-slate text-white px-3 min-h-[64px] flex items-center">
      <div className="flex-1 flex">
        {typeof back === "string" && <Link href={back} aria-label="Back" className={circle}>{arrow}</Link>}
        {typeof back === "function" && <button type="button" onClick={back} aria-label="Back" className={circle}>{arrow}</button>}
      </div>
      <p className="font-sans text-xl font-extrabold">dinner<span className="text-citrus">club</span></p>
      <div className="flex-1" />
    </header>
  );
}
