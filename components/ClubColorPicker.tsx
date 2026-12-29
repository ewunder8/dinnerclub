"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { CLUB_COLORS, cardPaint, type ClubColor } from "@/lib/club-colors";

type Props = { value: ClubColor; onChange: (color: ClubColor) => void };

/** Real radio buttons under the circles, so arrow keys and screen readers just work. */
export default function ClubColorPicker({ value, onChange }: Props) {
  const group = useId();
  return (
    <fieldset>
      <legend className="block text-sm font-semibold text-ink mb-3">Card color</legend>
      <div className="flex gap-4">
        {(Object.keys(CLUB_COLORS) as ClubColor[]).map((key) => {
          const c = CLUB_COLORS[key];
          return (
            <label
              key={key}
              className={`relative w-[52px] h-[52px] rounded-full flex items-center justify-center cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-[6px] has-[:focus-visible]:outline-ink ${
                value === key ? "ring-[3px] ring-slate ring-offset-2" : ""
              }`}
              style={{ background: cardPaint(key), color: c.text }}
            >
              <input
                type="radio"
                name={group}
                value={key}
                checked={value === key}
                onChange={() => onChange(key)}
                aria-label={c.name}
                className="sr-only"
              />
              {value === key && <Check aria-hidden="true" className="w-6 h-6" strokeWidth={3} />}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
