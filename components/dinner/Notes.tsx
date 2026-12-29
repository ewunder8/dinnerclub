"use client";

import { useState, type FormEvent } from "react";
import { addDinnerComment, deleteDinnerComment } from "@/app/clubs/[id]/dinners/[dinnerId]/actions";
import { field, plainButton, sectionHeading, textLink } from "@/components/styles";
import type { Note } from "@/lib/dinner-page";
import { useSave } from "@/lib/use-save";
import { cn } from "@/lib/utils";

const LONGEST = 100;

/** Short notes for everyone at the dinner. Once it's over they can only be read. */
export default function Notes({ dinnerId, userId, notes, open }: { dinnerId: string; userId: string; notes: Note[]; open: boolean }) {
  const [draft, setDraft] = useState("");
  const { busy, save } = useSave();
  if (!open && notes.length === 0) return null;

  const send = (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    // What was typed stays if it isn't saved
    if (body) save(() => addDinnerComment({ dinnerId, body }), () => setDraft(""));
  };

  return (
    <section className="flex flex-col gap-2.5">
      <h2 className={sectionHeading}>Notes</h2>
      {notes.map((note) => (
        <NoteBubble key={note.id} name={note.name} text={note.body}>
          {note.userId === userId && (
            <button type="button" disabled={busy} onClick={() => save(() => deleteDinnerComment({ commentId: note.id }))} aria-label={`Delete your note: ${note.body}`} className={cn(textLink, "text-[15px] text-red-700 hover:text-red-700 -mb-2")}>
              Delete
            </button>
          )}
        </NoteBubble>
      ))}
      {open && (
        <form onSubmit={send} className="flex gap-2">
          <input aria-label="Add a note" value={draft} maxLength={LONGEST} onChange={(e) => setDraft(e.target.value)} placeholder="Cash only, use the side door…" className={`${field} flex-1 min-w-0`} />
          <button type="submit" disabled={busy || !draft.trim()} className={cn(plainButton, "w-auto shrink-0")}>Send</button>
        </form>
      )}
    </section>
  );
}

export function NoteBubble({ name, text, children }: { name: string; text: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-2xl rounded-tl-md bg-snow px-4 py-2.5">
      <p className="text-[15px] font-bold">{name}</p>
      <p className="[overflow-wrap:anywhere] whitespace-pre-line">{text}</p>
      {children}
    </div>
  );
}
