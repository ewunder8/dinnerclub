import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { redirect } from "next/navigation";
import ProfileForm from "./ProfileForm";
import SignOutButton from "./SignOutButton";
import type { User } from "@/lib/supabase/database.types";

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();

  if (!authUser) redirect("/auth/login");

  // Admin client: dietary and email settings aren't readable from user sessions
  const { data: profile } = await createAdminClient()
    .from("users")
    .select("*")
    .eq("id", authUser.id)
    .single();

  if (!profile) redirect("/onboarding");

  return (
    <main className="min-h-screen bg-surface">
      <nav className="bg-slate px-6 py-4 flex items-center">
        <div className="flex-1">
          <a href="/dashboard" className="inline-flex items-center justify-center border border-white/20 hover:bg-white/10 transition-colors text-white w-9 h-9 rounded-full text-lg leading-none">←</a>
        </div>
        <h1 className="font-sans text-base font-bold text-white">Profile</h1>
        <div className="flex-1" />
      </nav>

      <div className="max-w-md mx-auto px-6 py-12">
        <div className="mb-8">
          <h2 className="font-sans text-3xl font-bold text-ink">Your profile</h2>
          <p className="text-ink-muted text-sm mt-2">
            This is how your name appears to club members.
          </p>
        </div>

        <div className="bg-white border border-black/8 rounded-2xl p-6">
          <ProfileForm user={profile as User} />
        </div>

        <div className="mt-6 border-t border-black/8 pt-6">
          <SignOutButton />
        </div>
      </div>
    </main>
  );
}
