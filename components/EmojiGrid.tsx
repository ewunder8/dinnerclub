"use client";

import { useState } from "react";
import { textLink } from "@/components/styles";
import { FOOD_EMOJIS } from "@/lib/emojis";
import { cn } from "@/lib/utils";

const SHORT = 12;

/** `short` starts with two rows, for screens where it isn't the main thing */
export default function EmojiGrid({ value, onPick, short = false }: { value: string; onPick: (emoji: string) => void; short?: boolean }) {
  const [all, setAll] = useState(!short);
  const shown = all ? FOOD_EMOJIS : FOOD_EMOJIS.slice(0, SHORT);
  const grid = (
    <div role="group" aria-label="Pick an emoji" className={cn("land grid grid-cols-6 gap-2", all && "sm:grid-cols-9")}>
      {shown.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onPick(emoji)}
          aria-label={`Use ${emoji}`}
          aria-pressed={emoji === value}
          className={`h-[50px] rounded-xl text-[25px] leading-none transition-colors ${emoji === value ? "bg-slate/20" : "hover:bg-snow"}`}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
  if (all) return grid;
  return (
    <div>
      {grid}
      <button type="button" onClick={() => setAll(true)} className={textLink}>Show more</button>
    </div>
  );
}
