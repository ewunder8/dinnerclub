import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-snow">
      <nav className="bg-slate px-6 py-4 flex items-center">
        <div className="flex-1">
          <a href="/" aria-label="Back to home" className="inline-flex items-center justify-center border border-white/20 hover:bg-white/10 transition-colors text-white w-9 h-9 rounded-full text-lg leading-none">←</a>
        </div>
        <p className="font-sans text-base font-bold text-white">
          dinner<span className="text-citrus">club</span>
        </p>
        <div className="flex-1" />
      </nav>

      <main className="max-w-2xl mx-auto px-6 py-10">
        <h1 className="font-sans text-3xl font-extrabold text-ink mb-2">{title}</h1>
        <p className="text-ink-faint text-sm mb-6">Last updated {LEGAL_UPDATED}</p>
        <p className="text-ink leading-relaxed mb-10">{intro}</p>
        <div className="flex flex-col gap-8">{children}</div>
        <footer className="border-t border-black/8 mt-12 pt-6 flex gap-5 text-sm font-semibold text-citrus-dark">
          <a href="/privacy" className="hover:underline">Privacy Policy</a>
          <a href="/terms" className="hover:underline">Terms of Service</a>
        </footer>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-sans text-lg font-bold text-ink mb-3">{title}</h2>
      <div className="flex flex-col gap-3 text-ink-muted leading-relaxed">{children}</div>
    </section>
  );
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="list-disc pl-5 flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i}>{item}</li>
      ))}
    </ul>
  );
}

export function ContactLink() {
  return (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-citrus-dark font-semibold hover:underline">
      {CONTACT_EMAIL}
    </a>
  );
}
