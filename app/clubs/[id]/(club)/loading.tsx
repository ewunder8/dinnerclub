/** While a tab loads. The card and the tabs stay where they are. */
export default function TabLoading() {
  return (
    <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-8 flex flex-col gap-6 animate-pulse" aria-busy="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="h-4 w-44 bg-black/10 rounded" />
          <div className="h-3 w-28 bg-black/5 rounded" />
        </div>
      ))}
    </div>
  );
}
