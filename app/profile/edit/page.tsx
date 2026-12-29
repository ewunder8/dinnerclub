import { redirect } from "next/navigation";
import { FOOD_NEEDS } from "@/lib/profile";
import { loginPath } from "@/lib/return-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import EditProfile from "./EditProfile";

export const metadata = { title: "Edit your card | dinnerclub" };

export default async function EditProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/profile/edit"));

  // Admin client: people's own sessions can't read the food columns
  const { data: me } = await createAdminClient()
    .from("users").select("name, city, beli_username, avatar_url, dietary_restrictions, dietary_public").eq("id", user.id).maybeSingle();
  if (!me) redirect("/onboarding");

  return (
    <EditProfile
      userId={user.id}
      now={{
        name: me.name ?? "", city: me.city ?? "", beli: me.beli_username ?? "", avatarUrl: me.avatar_url,
        needs: FOOD_NEEDS.filter((need) => me.dietary_restrictions?.includes(need)), showNeeds: me.dietary_public ?? true,
      }}
    />
  );
}
