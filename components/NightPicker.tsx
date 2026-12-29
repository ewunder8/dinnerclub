"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { MAX_NIGHTS, addDays, formatNight, weekendNights } from "@/lib/nights";
import { dateOnlyToTimestamp, formatTargetDay } from "@/lib/timezone";
import { sectionHeading, textLink } from "./styles";
import { cn } from "@/lib/utils";

type Props = {
  /** "YYYY-MM-DD", in order */
  nights: string[];
  onChange: (nights: string[]) => void;
  today: string;
  /** With 1, tapping another night moves there */
  max?: number;
  title?: string;
};

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS_AHEAD = 12;

const monthOf = (day: string) => day.slice(0, 7);
const shiftMonth = (month: string, by: number) => {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + by, 1)).toISOString().slice(0, 7);
};
const say = (day: string, options: Intl.DateTimeFormatOptions) => formatTargetDay(dateOnlyToTimestamp(day), options);

/** The next few Fridays and Saturdays, with the whole calendar behind "More dates". */
export default function NightPicker({ nights, onChange, today, max = MAX_NIGHTS, title }: Props) {
  const [calendar, setCalendar] = useState(false);
  const [month, setMonth] = useState(monthOf(max === 1 && nights[0] > today ? nights[0] : today));
  const full = max > 1 && nights.length >= max;

  const toggle = (day: string) =>
    onChange(max === 1 ? [day] : nights.includes(day) ? nights.filter((n) => n !== day) : [...nights, day].sort());

  const look = (day: string) => {
    const on = nights.includes(day);
    return {
      type: "button" as const,
      onClick: () => toggle(day),
      disabled: day < today || (full && !on),
      "aria-pressed": on,
      "aria-label": formatNight(day),
      tone: on ? "bg-slate border-slate text-white" : "bg-white border-ink-faint/50 text-ink enabled:hover:bg-snow disabled:text-ink-faint disabled:opacity-60",
    };
  };

  // Nights picked from the calendar stay in view next to the usual ones
  const usual = [...new Set([...weekendNights(today), ...nights])].sort();

  const firstDay = `${month}-01`;
  const blanks = new Date(dateOnlyToTimestamp(firstDay)).getUTCDay();
  const days: string[] = [];
  for (let day = firstDay; monthOf(day) === month; day = addDays(day, 1)) days.push(day);

  return (
    <section className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 aria-live="polite" className={sectionHeading}>{title ?? (full ? "Three nights, all set" : "Which nights? Up to 3")}</h2>
        <button type="button" onClick={() => setCalendar((open) => !open)} aria-expanded={calendar} className={cn(textLink, "shrink-0 text-[15px]")}>
          {calendar ? "Fewer dates" : "More dates"}
        </button>
      </div>

      {calendar ? (
        <div className="land border border-black/8 rounded-2xl p-3">
          <div className="flex items-center justify-between mb-1">
            <button type="button" aria-label="Previous month" disabled={month <= monthOf(today)} onClick={() => setMonth(shiftMonth(month, -1))} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-snow disabled:opacity-30">
              <ChevronLeft aria-hidden="true" className="w-5 h-5" />
            </button>
            <p aria-live="polite" className="font-bold">{say(firstDay, { month: "long", year: "numeric" })}</p>
            <button type="button" aria-label="Next month" disabled={month >= shiftMonth(monthOf(today), MONTHS_AHEAD)} onClick={() => setMonth(shiftMonth(month, 1))} className="w-11 h-11 rounded-full flex items-center justify-center hover:bg-snow disabled:opacity-30">
              <ChevronRight aria-hidden="true" className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {WEEKDAYS.map((name) => (
              <span key={name} aria-hidden="true" className="py-1 text-center text-[13px] text-ink-muted">{name}</span>
            ))}
            {days.map((day, i) => {
              const { tone, ...button } = look(day);
              return (
                <button key={day} {...button} style={i === 0 ? { gridColumnStart: blanks + 1 } : undefined} className={`h-11 rounded-xl text-[15px] font-semibold transition-colors ${tone} border-0`}>
                  {Number(day.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-2">
          {usual.map((day) => {
            const { tone, ...button } = look(day);
            return (
              <button key={day} {...button} className={`min-h-[60px] rounded-xl border flex flex-col items-center justify-center leading-tight transition-colors ${tone}`}>
                <span className="text-sm">{say(day, { weekday: "long" })}</span>
                <span className="text-[17px] font-bold">{say(day, { month: "short", day: "numeric" })}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
