/** Shown while a screen with a card on top loads. */
export default function CardLoading({ rows = 2 }: { rows?: number }) {
  return (
    <main className="min-h-dvh bg-surface" aria-busy="true">
      <div className="bg-slate h-16" />
      <div className="max-w-2xl mx-auto px-5 pt-5 flex flex-col gap-7 animate-pulse">
        <div className="h-8 w-48 bg-black/10 rounded-lg -mb-3" />
        <div>
          <div className="mx-3.5 h-3 rounded-t-xl bg-black/10" />
          <div className="h-64 rounded-t-md rounded-b-[20px] bg-snow" />
        </div>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-black/10 rounded-full shrink-0" />
            <div className="flex-1 flex flex-col gap-2">
              <div className="h-4 w-40 bg-black/10 rounded" />
              <div className="h-3 w-24 bg-black/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
