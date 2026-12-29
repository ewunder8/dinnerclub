"use client";

import { useId, useState } from "react";
import { field } from "@/components/styles";

type Props = { label: string; value: string; onChange: (value: string) => void; isNew?: boolean; hint?: string };

/** A password with a way to look at it, instead of typing it twice. */
export default function PasswordField({ label, value, onChange, isNew = false, hint }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="font-bold">{label}</label>
      <div className="relative">
        <input
          id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} required
          autoComplete={isNew ? "new-password" : "current-password"} autoCapitalize="none" spellCheck={false}
          aria-describedby={hint ? `${id}-hint` : undefined} className={`${field} pr-20`}
        />
        <button type="button" aria-pressed={shown} aria-label="Show password" onClick={() => setShown(!shown)} className="absolute right-1 inset-y-0 min-w-[56px] px-3 text-[15px] font-semibold underline underline-offset-4">
          {shown ? "Hide" : "Show"}
        </button>
      </div>
      {hint && <p id={`${id}-hint`} className="text-[15px] text-ink-muted">{hint}</p>}
    </div>
  );
}
