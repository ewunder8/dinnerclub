import { redirect } from "next/navigation";
import { todayIn } from "@/lib/nights";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import OneOffForm from "./OneOffForm";

export const metadata = { title: "One dinner | dinnerclub" };

export default async function NewOneOffDinnerPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/dinners/new"));

  const { data: profile } = await supabase.from("users").select("city").eq("id", user.id).maybeSingle();
  return <OneOffForm city={profile?.city ?? null} serverToday={todayIn(null)} />;
}
