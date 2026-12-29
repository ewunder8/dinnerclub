import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import NavUser from "@/components/NavUser";
import EditorialFeed from "@/components/EditorialFeed";
import { newsCity, newsCityName, newsCityNames } from "@/lib/news";

export default async function PressPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) redirect("/auth/login");

  const { data: profile } = await supabase
    .from("users")
    .select("name, avatar_url, city")
    .eq("id", user.id)
    .single();

  const city = newsCity(profile?.city);

  return (
    <main className="min-h-screen bg-surface">
      <nav className="bg-slate px-6 py-4 flex items-center">
        <div className="flex-1">
          <a href="/dashboard" className="inline-flex items-center justify-center border border-white/20 hover:bg-white/10 transition-colors text-white w-9 h-9 rounded-full text-lg leading-none">←</a>
        </div>
        <h1 className="font-sans text-base font-bold text-white">From the Press</h1>
        <div className="flex-1 flex justify-end">
          <NavUser name={profile?.name} email={user.email} avatarUrl={profile?.avatar_url} />
        </div>
      </nav>

      <div className="max-w-2xl mx-auto px-6 py-10">
        {!city ? (
          <div className="text-center py-16">
            <p className="text-4xl mb-4">📰</p>
            <p className="font-semibold text-ink mb-2">Not available in your city yet</p>
            <p className="text-ink-muted text-sm">
              We cover {newsCityNames()} so far. If you eat in one of them, set it as your city in your{" "}
              <a href="/profile" className="underline underline-offset-2 text-ink">profile</a>.
            </p>
          </div>
        ) : (
          <EditorialFeed city={city} cityName={newsCityName(city)} />
        )}
      </div>
    </main>
  );
}
