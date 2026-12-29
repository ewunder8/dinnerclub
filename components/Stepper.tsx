import { Minus, Plus } from "lucide-react";

const round = "w-11 h-11 rounded-full border-[1.5px] border-slate bg-white text-slate flex items-center justify-center hover:bg-snow transition-colors disabled:opacity-40";

/** A number with minus and plus. `one` names what's counted, like "guest". */
export default function Stepper({ value, min, max, one, onChange }: { value: number; min: number; max: number; one: string; onChange: (value: number) => void }) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <button type="button" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={`One fewer ${one}`} className={round}>
        <Minus aria-hidden="true" className="w-5 h-5" />
      </button>
      <span aria-live="polite" className="min-w-[2ch] text-center text-lg font-bold">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={`One more ${one}`} className={round}>
        <Plus aria-hidden="true" className="w-5 h-5" />
      </button>
    </div>
  );
}
