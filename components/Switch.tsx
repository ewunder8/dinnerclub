/** A setting that's on or off, with its name and what it means. */
export default function Switch({ label, hint, on, busy, onChange }: { label: string; hint?: string; on: boolean; busy?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} disabled={busy} onClick={() => onChange(!on)} className="w-full min-h-[64px] py-2.5 flex items-center justify-between gap-4 text-left disabled:opacity-60">
      <span className="min-w-0">
        <span className="block font-bold">{label}</span>
        {hint && <span className="block text-[15px] text-ink-muted">{hint}</span>}
      </span>
      <span aria-hidden="true" className={`shrink-0 w-[52px] h-8 rounded-full p-1 flex transition-colors ${on ? "bg-yes justify-end" : "bg-ink-faint justify-start"}`}>
        <span className="w-6 h-6 rounded-full bg-white" />
      </span>
    </button>
  );
}
