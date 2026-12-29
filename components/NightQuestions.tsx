"use client";

import { sectionHeading, textLink } from "@/components/styles";
import { formatNight, type NightAnswer, type NightAnswers } from "@/lib/nights";

const CHOICES: { value: NightAnswer; label: string; on: string }[] = [
  { value: "yes", label: "Yes", on: "bg-yes border-yes text-white" },
  { value: "maybe", label: "Maybe", on: "bg-maybe border-maybe text-ink" },
  { value: "no", label: "No", on: "bg-ink-muted border-ink-muted text-white" },
];

type Props = {
  nights: string[];
  answers: NightAnswers;
  /** The nights that changed, with their new answers */
  onAnswer: (changed: NightAnswers) => void;
};

/** "Can you make it?", one row of Yes, Maybe and No for each night. */
export default function NightQuestions({ nights, answers, onAnswer }: Props) {
  return (
    <section className="flex flex-col gap-4">
      <h2 className={sectionHeading}>Can you make it?</h2>
      {nights.map((night) => (
        <div key={night} role="group" aria-label={formatNight(night)} className="flex flex-col gap-2">
          <p className="font-semibold">{formatNight(night)}</p>
          <div className="grid grid-cols-3 gap-2">
            {CHOICES.map(({ value, label, on }) => (
              <button
                key={value}
                type="button"
                aria-pressed={answers[night] === value}
                onClick={() => onAnswer({ [night]: value })}
                className={`min-h-[48px] rounded-xl border font-bold transition-colors ${
                  answers[night] === value ? on : "bg-white border-ink-faint/50 text-ink hover:bg-snow"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onAnswer(Object.fromEntries(nights.map((night) => [night, "no"])))}
        className={`${textLink} self-start`}
      >
        {nights.length === 1 ? "I can't make it" : "None of these work for me"}
      </button>
    </section>
  );
}
