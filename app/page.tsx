import Link from "next/link";
import { redirect } from "next/navigation";
import SampleVote from "@/components/SampleVote";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";

const FACTS = [
  { title: "Private by default", text: "People join with a link from a friend. There's no public list of clubs." },
  { title: "Plans change", text: "Can't use your table? Offer the seats to the club." },
  { title: "No club? No problem", text: "Plan a single dinner for a birthday and share the link." },
];

const linkStyle = "inline-flex items-center min-h-[44px] font-semibold underline underline-offset-4";

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect("/dashboard");

  return (
    <div className="min-h-dvh bg-surface flex flex-col">
      <div className="bg-slate text-white">
        <header className="max-w-6xl mx-auto px-5 lg:px-8 min-h-[64px] flex items-center justify-between">
          <p className="font-sans text-2xl font-extrabold tracking-tight">dinner<span className="text-citrus">club</span></p>
          <Link href="/auth/login" className={linkStyle}>Log in</Link>
        </header>
        <main className="max-w-6xl mx-auto px-5 lg:px-8 pt-5 pb-10 lg:pt-12 lg:pb-24 grid gap-x-20 gap-y-7 lg:grid-cols-[minmax(0,1fr)_400px] lg:grid-rows-[1fr_auto_auto_1fr]">
          <div className="lg:row-start-2">
            <h1 className="font-sans text-[clamp(25px,8vw,48px)] lg:text-[56px] font-extrabold leading-[1.04] tracking-tight">Stop debating.<br />Start eating.</h1>
            <p className="mt-4 text-lg max-w-[34ch]">Start a club with your friends, vote on a place, and get everyone to the table.</p>
          </div>
          <div className="lg:col-start-2 lg:row-start-1 lg:row-span-4 lg:self-center"><SampleVote /></div>
          <div className="pt-2 lg:row-start-3 lg:pt-0 flex flex-col items-center gap-3 lg:flex-row lg:gap-5">
            <Link href={loginPath("/clubs/new", { signup: true })} className="flex items-center justify-center w-full lg:w-auto min-h-[56px] rounded-xl bg-white px-7 text-[17px] font-bold text-slate hover:bg-snow transition-colors">Start your club</Link>
            <p>Free, for friends only.</p>
          </div>
        </main>
      </div>

      <section aria-label="Good to know" className="flex-1 w-full max-w-6xl mx-auto px-5 lg:px-8 py-11 grid gap-x-12 gap-y-6 content-start md:grid-cols-3">
        {FACTS.map(({ title, text }) => (
          <div key={title}>
            <h2 className="font-body text-[17px] font-bold">{title}</h2>
            <p className="mt-1 text-ink-muted">{text}</p>
          </div>
        ))}
      </section>

      <footer className="border-t border-black/8 px-5 py-4 flex flex-wrap items-center justify-center gap-x-6 text-[15px] text-ink-muted">
        <span>© {new Date().getFullYear()} dinnerclub</span>
        <Link href="/privacy" className={`${linkStyle} text-slate`}>Privacy</Link>
        <Link href="/terms" className={`${linkStyle} text-slate`}>Terms</Link>
      </footer>
    </div>
  );
}
