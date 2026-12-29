"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";

type Props = {
  title: string;
  onClose: () => void;
  /** Shows a back arrow, for the second step of a sheet */
  onBack?: () => void;
  /** Keeps its height while what's inside changes, like search results */
  tall?: boolean;
  /** Stays in reach at the bottom */
  footer?: ReactNode;
  children: ReactNode;
};

const round = "w-11 h-11 rounded-full flex items-center justify-center hover:bg-snow transition-colors shrink-0";

/**
 * A panel over the page. It's a real <dialog>, so the browser keeps the keyboard
 * inside it and closes it on Escape. Focus goes back to the button that opened it.
 * Render it only while it's open.
 */
export default function Sheet({ title, onClose, onBack, tall = false, footer, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // Noted before a field inside takes the focus
  const [opener] = useState(() => (typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null)));

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      dialog?.close();
      opener?.focus();
    };
  }, [opener]);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`sheet land w-full max-w-full sm:max-w-md max-h-[88dvh] ${tall ? "h-[88dvh]" : ""} rounded-t-3xl sm:rounded-3xl bg-surface text-ink p-0 overflow-y-auto`}
    >
      <div className="min-h-full flex flex-col">
        <div className={`flex-1 px-5 pt-5 flex flex-col gap-4 ${footer ? "pb-4" : "pb-8 sm:pb-6"}`}>
          <div className="flex items-center justify-between gap-3">
            {onBack && (
              <button type="button" onClick={onBack} aria-label="Back" className={`${round} -ml-2`}>
                <ArrowLeft aria-hidden="true" className="w-5 h-5" />
              </button>
            )}
            <h2 className="flex-1 min-w-0 font-sans font-extrabold text-2xl leading-tight [overflow-wrap:anywhere]">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className={`${round} -mr-2`}>
              <X aria-hidden="true" className="w-5 h-5" />
            </button>
          </div>
          {children}
        </div>
        {footer && (
          <div className="sticky bottom-0 bg-surface border-t border-black/8 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
            {footer}
          </div>
        )}
      </div>
    </dialog>
  );
}
