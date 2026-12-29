import NewsLoading from "./NewsLoading";

export default function PressLoading() {
  return (
    <main className="min-h-dvh bg-surface">
      <div className="bg-slate h-16" />
      <div className="max-w-2xl mx-auto px-5 pt-6"><NewsLoading /></div>
    </main>
  );
}
