import { Suspense } from "react";
import { redirect } from "next/navigation";
import { googleProfile } from "@/lib/google-profile";
import { MAX_NAME, tidy } from "@/lib/profile";
import { loginPath, safeReturnPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import SetUpCard from "./SetUpCard";

export const metadata = { title: "Your place card | dinnerclub" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const params = await searchParams;
  const next = safeReturnPath(typeof params.next === "string" ? params.next : null);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath(`/onboarding?next=${encodeURIComponent(next)}`));

  const { data: profile } = await supabase.from("users").select("name").eq("id", user.id).maybeSingle();
  if (profile?.name) redirect(next);

  const google = googleProfile(user);
  return (
    <Suspense>
      <SetUpCard userId={user.id} googleName={tidy(google.name, MAX_NAME)} googlePhoto={google.photo} next={next} />
    </Suspense>
  );
}
