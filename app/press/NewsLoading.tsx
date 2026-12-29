export default function NewsLoading() {
  return (
    <div role="status" className="flex flex-col gap-5">
      <span className="sr-only">Getting the news…</span>
      <div className="aspect-[16/10] rounded-2xl bg-snow animate-pulse" />
      {[1, 2, 3].map((n) => (
        <div key={n} className="flex gap-4 animate-pulse">
          <div className="flex-1 flex flex-col gap-2"><div className="h-5 rounded bg-snow" /><div className="h-5 w-2/3 rounded bg-snow" /></div>
          <div className="w-24 h-24 rounded-xl bg-snow" />
        </div>
      ))}
    </div>
  );
}
