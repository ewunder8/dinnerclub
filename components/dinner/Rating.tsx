import { Star } from "lucide-react";
import { NoteBubble } from "@/components/dinner/Notes";
import { chip, field, sectionHeading } from "@/components/styles";
import { RATING_TAGS } from "@/lib/countdown";
import { RATING_NOTE_LENGTH, type RatingAnswers, type RatingResults } from "@/lib/ratings";

const WORDS = ["Tap a star", "Not for us", "It was fine", "Good", "Really good", "One of the best"];
const PARTS = [["Food", "food"], ["Vibe", "vibe"], ["Value", "value"]] as const;

function Stars({ name, value, onPick, big = false }: { name: string; value: number; onPick: (stars: number) => void; big?: boolean }) {
  return (
    <div role="group" aria-label={name} className={big ? "grid grid-cols-5 max-w-[320px]" : "flex"}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-label={`${name}, ${n} ${n === 1 ? "star" : "stars"}`} aria-pressed={value === n} onClick={() => onPick(n)} className={`${big ? "h-16" : "w-11 h-11"} flex items-center justify-center rounded-xl hover:bg-snow transition-colors`}>
          <Star aria-hidden="true" strokeWidth={1.6} className={`${big ? "w-11 h-11" : "w-7 h-7"} text-slate ${n <= value ? "fill-citrus" : "fill-white"}`} />
        </button>
      ))}
    </div>
  );
}

/** One tap on a star is a whole rating. The rest shows up after that, and can be skipped. */
export function RatingForm({ answers, onChange }: { answers: RatingAnswers; onChange: (answers: RatingAnswers) => void }) {
  const set = (change: Partial<RatingAnswers>) => onChange({ ...answers, ...change });
  const tags = answers.tags ?? [];

  return (
    <section aria-label="Your rating" className="flex flex-col gap-6">
      <div>
        <Stars name="Overall" value={answers.overall} onPick={(overall) => set({ overall })} big />
        <p aria-live="polite" className="mt-1 text-lg font-bold">{WORDS[answers.overall]}</p>
      </div>
      {answers.overall > 0 && (
        <div className="land flex flex-col gap-6">
          <p className="text-ink-muted -mt-4">That&apos;s all you need. Add more if you like.</p>
          <div>
            {PARTS.map(([name, key]) => (
              <div key={key} className="flex items-center justify-between min-h-[52px] border-b border-black/8">
                <span className="font-semibold">{name}</span>
                {/* Tapping the same star again takes it back */}
                <Stars name={name} value={answers[key] ?? 0} onPick={(stars) => set({ [key]: answers[key] === stars ? null : stars })} />
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-2.5">
            <h2 className={sectionHeading}>Would you go back?</h2>
            <div className="flex gap-2">
              {([[true, "Yes"], [false, "No"]] as const).map(([value, label]) => {
                const on = answers.wouldReturn === value;
                return <button key={label} type="button" aria-pressed={on} onClick={() => set({ wouldReturn: on ? null : value })} className={`${chip(on)} min-w-[80px] text-center`}>{label}</button>;
              })}
            </div>
          </div>
          <div className="flex flex-col gap-2.5">
            <h2 className={sectionHeading}>What was it like?</h2>
            <div className="flex flex-wrap gap-2">
              {RATING_TAGS.map((tag) => {
                const on = tags.includes(tag);
                return <button key={tag} type="button" aria-pressed={on} onClick={() => set({ tags: on ? tags.filter((t) => t !== tag) : [...tags, tag] })} className={chip(on)}>{tag}</button>;
              })}
            </div>
          </div>
          <label className="flex flex-col gap-2.5">
            <span className={sectionHeading}>What should people order?</span>
            <textarea rows={3} maxLength={RATING_NOTE_LENGTH} value={answers.note ?? ""} onChange={(e) => set({ note: e.target.value })} placeholder="Get the mussels. Skip the dessert." className={field} />
          </label>
        </div>
      )}
    </section>
  );
}

/** What everyone thought, once you've said what you think. */
export function RatingSummary({ results, nameOf, children }: { results: RatingResults; nameOf: (userId: string) => string; children?: React.ReactNode }) {
  return (
    <section aria-label="Ratings" className="flex flex-col gap-4">
      {results.scores.length > 0 && (
        <dl className="grid grid-cols-3 gap-2">
          {results.scores.map(({ name, score }) => (
            <div key={name} className="rounded-xl bg-snow px-3.5 py-3 flex flex-col-reverse">
              <dt className="text-[15px] text-ink-muted">{name}</dt>
              <dd className="font-sans font-extrabold text-[25px] leading-tight">{score}</dd>
            </div>
          ))}
        </dl>
      )}
      {results.goBack && <p className="text-[17px] font-bold">{results.goBack}</p>}
      {results.tags.length > 0 && <p className="text-ink-muted">People said: {results.tags.join(", ").toLowerCase()}.</p>}
      {results.notes.map(({ userId, note }) => <NoteBubble key={userId} name={nameOf(userId)} text={note} />)}
      {children}
    </section>
  );
}
