import type { ReactNode } from "react";

/** Keeps a screen's main button in reach. Put it last on the page. */
export default function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-10 bg-surface border-t border-black/8 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="max-w-2xl mx-auto flex flex-col gap-1 items-center">{children}</div>
    </div>
  );
}
