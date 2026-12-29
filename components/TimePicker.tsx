"use client";

import { useState } from "react";
import { chip, field, sectionHeading } from "./styles";

const TIMES = [["18:30", "6:30 PM"], ["19:00", "7:00 PM"], ["19:30", "7:30 PM"], ["20:00", "8:00 PM"]];

/** The usual dinner times, and any other behind "Other". `value` is "19:30", or "" for none. */
export default function TimePicker({ label, value, onChange }: { label: string; value: string; onChange: (time: string) => void }) {
  const [other, setOther] = useState(value !== "" && !TIMES.some(([time]) => time === value));
  return (
    <section className="flex flex-col gap-2.5">
      <h3 className={sectionHeading}>{label}</h3>
      <div className="flex flex-wrap gap-2">
        {TIMES.map(([time, words]) => (
          <button key={time} type="button" aria-pressed={!other && value === time} onClick={() => { setOther(false); onChange(time); }} className={chip(!other && value === time)}>
            {words}
          </button>
        ))}
        <button type="button" aria-pressed={other} onClick={() => { if (!other) onChange(""); setOther(true); }} className={chip(other)}>Other</button>
      </div>
      {other && (
        <input type="time" aria-label="Time" autoFocus={value === ""} value={value} onChange={(e) => onChange(e.target.value)} className={`${field} land max-w-[180px]`} />
      )}
    </section>
  );
}
