type LinkTo = { href: string; label: string };

type Props = {
  emoji: string;
  title: string;
  message: string;
  action?: LinkTo;
  secondary?: LinkTo;
};

/** Full page shown when a shared link can't take someone where they wanted to go. */
export default function LinkProblem({
  emoji,
  title,
  message,
  action = { href: "/", label: "Go to dinnerclub" },
  secondary,
}: Props) {
  return (
    <main className="min-h-screen bg-slate flex flex-col items-center justify-center p-6">
      <p className="font-sans text-xl font-extrabold text-white/40 mb-12">
        dinner<span className="text-citrus">club</span>
      </p>
      <div className="w-full max-w-sm bg-surface rounded-3xl p-8 sm:p-10 text-center shadow-2xl [overflow-wrap:anywhere]">
        <div className="w-16 h-16 bg-snow rounded-full flex items-center justify-center text-3xl mx-auto mb-5">
          {emoji}
        </div>
        <h1 className="font-sans text-2xl font-bold mb-3">{title}</h1>
        <p className="text-ink-muted text-sm leading-relaxed mb-6">{message}</p>
        <a
          href={action.href}
          className="block w-full bg-slate text-white text-center font-bold py-3 rounded-xl hover:bg-slate-light transition-colors"
        >
          {action.label}
        </a>
        {secondary && (
          <a href={secondary.href} className="inline-block text-ink-muted text-sm underline mt-4 py-2 hover:text-ink transition-colors">
            {secondary.label}
          </a>
        )}
      </div>
    </main>
  );
}
