"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * A panel over the page. It's a real <dialog>, so the browser keeps the keyboard
 * inside it, closes it on Escape, and puts focus back afterwards.
 * Render it only while it's open.
 */
export default function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="sheet land w-full max-w-full sm:max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-3xl bg-surface text-ink p-0 overflow-y-auto"
    >
      <div className="px-5 pt-5 pb-8 sm:pb-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-sans font-extrabold text-2xl leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center hover:bg-snow transition-colors shrink-0">
            <X aria-hidden="true" className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
