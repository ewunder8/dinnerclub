export default function PastDinnersLoading() {
  return (
    <main className="min-h-dvh bg-surface" aria-busy="true">
      <div className="bg-slate h-16" />
      <div className="max-w-2xl mx-auto px-5 pt-6 flex flex-col gap-3 animate-pulse">
        <div className="h-8 w-56 bg-black/10 rounded-lg mb-4" />
        {[1, 2, 3].map((n) => <div key={n} className="h-24 rounded-2xl bg-snow" />)}
      </div>
    </main>
  );
}
