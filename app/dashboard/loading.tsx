export default function DashboardLoading() {
  return (
    <main className="min-h-screen bg-surface" aria-busy="true">
      <nav className="bg-slate px-5 py-3.5 flex items-center justify-between">
        <div className="w-32 h-6 bg-white/20 rounded-lg animate-pulse" />
        <div className="w-9 h-9 bg-white/20 rounded-full animate-pulse" />
      </nav>
      <div className="max-w-2xl mx-auto px-5 pt-5 flex flex-col gap-7 animate-pulse">
        <div>
          <div className="mx-3.5 h-3 rounded-t-xl bg-black/10" />
          <div className="h-64 rounded-t-md rounded-b-[20px] bg-snow" />
        </div>
        {[1, 2].map((i) => (
          <div key={i} className="flex items-center gap-3.5">
            <div className="w-11 h-11 bg-black/10 rounded-xl shrink-0" />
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
