"use client";

import { useEffect, useRef, useState } from "react";
import EmojiGrid from "@/components/EmojiGrid";
import { plainButton, textLink } from "@/components/styles";
import { photoProblem } from "@/lib/photo";
import { cn } from "@/lib/utils";

/** A photo that hasn't been uploaded yet, an emoji or address, or null for their initials */
export type Face = File | string | null;

/** What to show for a face. A photo is shown straight from their phone, before it's uploaded. */
export function useFacePreview(face: Face): string | null {
  const [photo, setPhoto] = useState<string | null>(null);
  useEffect(() => {
    if (!(face instanceof File)) return;
    // Read as text, because a face only counts as a photo when its address starts with "http" or "data:"
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(face);
    return () => { reader.onload = null; setPhoto(null); };
  }, [face]);
  return face instanceof File ? photo : face;
}

/** Nothing is uploaded here: the screen does that when they save. */
export default function FacePicker({ face, onChange, googlePhoto }: { face: Face; onChange: (face: Face) => void; googlePhoto?: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const pick = (file: File | undefined) => {
    if (!file) return;
    const wrong = photoProblem(file);
    setProblem(wrong);
    if (!wrong) onChange(file);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <button type="button" onClick={() => input.current?.click()} className={cn(plainButton, "w-auto")}>Upload a photo</button>
        {googlePhoto && face !== googlePhoto && <button type="button" onClick={() => onChange(googlePhoto)} className={textLink}>Use my Google photo</button>}
        {face !== null && <button type="button" onClick={() => onChange(null)} className={textLink}>Use my initials</button>}
      </div>
      <input
        ref={input} type="file" accept="image/*" hidden aria-label="Your photo"
        onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }}
      />
      <p role="alert" className="text-sm text-red-700 empty:hidden">{problem}</p>
      <p className="font-bold">Or pick a face</p>
      <EmojiGrid short value={typeof face === "string" ? face : ""} onPick={onChange} />
    </div>
  );
}
