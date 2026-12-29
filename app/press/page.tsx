import Link from "next/link";
import { redirect } from "next/navigation";
import TopBar from "@/components/TopBar";
import { mainButton } from "@/components/styles";
import { rows } from "@/lib/dashboard-data";
import { newsCity, newsCityName, newsCityNames } from "@/lib/news";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import NewsFeed from "./NewsFeed";

export const metadata = { title: "Restaurant news | dinnerclub" };

const bigHeading = "font-sans text-[28px] font-extrabold leading-[1.12] [overflow-wrap:anywhere]";

export default async function PressPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/press"));

  const [{ data: me }, memberships] = await Promise.all([
    supabase.from("users").select("city").eq("id", user.id).maybeSingle(),
    supabase.from("club_members").select("clubs ( id, name, emoji, color )").eq("user_id", user.id).order("joined_at").then(rows),
  ]);
  const theirs = me?.city?.trim();
  const city = newsCity(theirs);
  const clubs = memberships.flatMap((membership) => membership.clubs ?? []);
  const saved = city && clubs.length > 0
    ? await supabase.from("club_wishlist").select("club_id, place_id").in("club_id", clubs.map((club) => club.id)).then(rows)
    : [];

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Restaurant news" back="/dashboard" />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-10 flex flex-col gap-5">
        {city ? (
          <>
            <h2 className={bigHeading}>Eating in {newsCityName(city)}</h2>
            <NewsFeed
              city={city}
              cityName={newsCityName(city)}
              clubs={clubs.map((club) => ({ ...club, saved: saved.filter((row) => row.club_id === club.id).map((row) => row.place_id) }))}
            />
          </>
        ) : (
          <>
            <h2 className={bigHeading}>{theirs ? `No news for ${theirs} yet` : "Where do you eat?"}</h2>
            <p className="text-ink-muted">We cover {newsCityNames()} so far.</p>
            <Link href="/profile/edit#city" className={cn(mainButton, "sm:w-auto sm:self-start")}>{theirs ? "Change my city" : "Add my city"}</Link>
          </>
        )}
      </div>
    </main>
  );
}
