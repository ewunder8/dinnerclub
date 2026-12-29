import type { ReactNode } from "react";
import LogoBar from "./LogoBar";

/** A whole page that says one thing and offers what to do next. */
export default function MessagePage({ title, message, children }: { title: string; message: ReactNode; children?: ReactNode }) {
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <LogoBar />
      <div className="w-full max-w-md mx-auto px-5 pt-10 pb-12 flex flex-col gap-3 [overflow-wrap:anywhere]">
        <h1 className="font-sans text-[28px] font-extrabold leading-[1.12]">{title}</h1>
        <p className="text-ink-muted">{message}</p>
        {children && <div className="mt-4 flex flex-col items-start gap-2">{children}</div>}
      </div>
    </main>
  );
}
