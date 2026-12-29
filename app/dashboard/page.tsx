import Link from "next/link";
import { redirect } from "next/navigation";
import { Plus } from "lucide-react";
import BottomBar from "@/components/BottomBar";
import ClubTile from "@/components/ClubTile";
import InstallBanner from "@/components/InstallBanner";
import NavUser from "@/components/NavUser";
import { mainButton, sectionHeading, textLink } from "@/components/styles";
import { cardPaint, clubColors } from "@/lib/club-colors";
import { buildDashboard } from "@/lib/dashboard";
import { loadDashboardData } from "@/lib/dashboard-data";
import { hostFirstName } from "@/lib/dinner-link";
import { newsCity, newsCityName } from "@/lib/news";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import DashboardTop from "./DashboardTop";
import Headlines from "./Headlines";
import PlanDinnerButton from "@/components/PlanDinnerButton";

const INVITE_ERRORS: Record<string, string> = {
  invite_expired: "That invite link has expired or was replaced. Ask your friend to send you a new one.",
  invalid_invite: "That invite link isn't for a club. Ask your friend to send you a new one.",
};

export default async function DashboardPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  const searchParams = await props.searchParams;
  const inviteError = searchParams.error ? INVITE_ERRORS[searchParams.error] : undefined;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const now = new Date();
  const [{ data: profile }, data] = await Promise.all([
    supabase.from("users").select("name, avatar_url, city").eq("id", user.id).maybeSingle(),
    loadDashboardData({ supabase, admin: createAdminClient(), user: { id: user.id, email: user.email ?? null }, now }),
  ]);

  if (!profile) redirect("/onboarding");

  const { card, tasks, upcoming, clubs } = buildDashboard({ now, ...data });
  const news = newsCity(profile.city);

  return (
    <main className="min-h-screen bg-surface flex flex-col">
      <nav className="bg-slate px-5 py-3.5 flex items-center justify-between">
        <h1 className="font-sans text-2xl font-extrabold tracking-tight text-white">
          dinner<span className="text-citrus">club</span>
        </h1>
        <NavUser name={profile.name} email={user.email} avatarUrl={profile.avatar_url} />
      </nav>
      <InstallBanner />

      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-7">
        {inviteError && (
          <p role="alert" className="bg-snow rounded-2xl px-5 py-4 text-ink">{inviteError}</p>
        )}

        <DashboardTop card={card} tasks={tasks} myName={hostFirstName(profile.name) ?? ""} />

        {upcoming.length > 0 && (
          <section>
            <h2 className={sectionHeading}>Also coming up</h2>
            <ul>
              {upcoming.map((dinner) => (
                <li key={dinner.key} className="border-b border-black/8">
                  <Link href={dinner.href} className="flex items-center gap-3.5 min-h-[68px] py-2 hover:bg-snow transition-colors">
                    <ClubTile emoji={dinner.emoji} color={dinner.color} />
                    <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                      <span className="block font-bold text-ink">{dinner.title}</span>
                      <span className="block text-sm text-ink-muted">{dinner.line}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          {clubs.length > 0 && (
            <>
              <h2 className={`${sectionHeading} mb-3`}>Your clubs</h2>
              <ul className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3.5">
                {clubs.map((club) => {
                  const c = clubColors(club.color);
                  return (
                    <li key={club.id} className="min-w-0">
                      <Link href={`/clubs/${club.id}`} className="flex flex-col h-full rounded-2xl">
                        <span aria-hidden="true" className="h-[7px] mx-2.5 rounded-t-lg" style={{ background: c.fold }} />
                        <span className="flex-1 min-h-[124px] rounded-t rounded-b-2xl p-3.5 flex flex-col gap-2.5" style={{ background: cardPaint(club.color), color: c.text }}>
                          <span aria-hidden="true" className="w-10 h-10 rounded-full flex items-center justify-center text-[22px] leading-none" style={{ background: c.circle }}>
                            {club.emoji || "🍽️"}
                          </span>
                          <span>
                            <span className="block font-sans font-bold text-[17px] leading-tight [overflow-wrap:anywhere]">{club.name}</span>
                            <span className="block text-sm mt-1" style={{ color: c.smallText }}>{club.line}</span>
                          </span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
                <li>
                  <Link href="/clubs/new" className="mt-[7px] h-[calc(100%-7px)] min-h-[124px] rounded-2xl border-2 border-dashed border-ink-faint flex flex-col items-center justify-center gap-1 font-bold text-slate hover:bg-snow transition-colors">
                    <Plus aria-hidden="true" className="w-5 h-5" />
                    New club
                  </Link>
                </li>
              </ul>
            </>
          )}
          <Link href="/discover" className={`${textLink} ${clubs.length > 0 ? "mt-2" : ""}`}>Past dinners</Link>
        </section>

        {news && <Headlines city={news} cityName={newsCityName(news)} />}
      </div>

      <BottomBar>
        {card?.kind === "welcome" ? (
          <>
            <Link href="/dinners/new" className={textLink}>Plan a one-off dinner</Link>
            <Link href="/clubs/new" className={mainButton}>Create your first club</Link>
          </>
        ) : (
          <PlanDinnerButton clubs={clubs} />
        )}
      </BottomBar>
    </main>
  );
}
