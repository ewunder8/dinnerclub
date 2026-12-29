"use client";

import { FOOD_EMOJIS } from "@/lib/emojis";

export default function EmojiGrid({ value, onPick }: { value: string; onPick: (emoji: string) => void }) {
  return (
    <div role="group" aria-label="Pick an emoji" className="land grid grid-cols-6 sm:grid-cols-11 gap-2">
      {FOOD_EMOJIS.map((emoji) => (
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
}
