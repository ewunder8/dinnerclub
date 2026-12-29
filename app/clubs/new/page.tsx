import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import NewClubForm from "./NewClubForm";

export const metadata: Metadata = { title: "New club | dinnerclub" };

export default async function NewClubPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/clubs/new"));

  const { data: profile } = await supabase.from("users").select("city").eq("id", user.id).maybeSingle();
  return <NewClubForm homeCity={profile?.city ?? ""} />;
}
