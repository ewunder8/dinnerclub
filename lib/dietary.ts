import { createAdminClient } from "@/lib/supabase/admin";

// Dietary info that a club's members have chosen to share, combined and deduped.
// Uses the admin client because dietary columns aren't readable from user sessions
// (migration 027). Server only: call it after confirming the viewer is in the club.
export async function getClubDietaryNeeds(clubId: string): Promise<string[]> {
  const { data } = await createAdminClient()
    .from("club_members")
    .select("users ( dietary_restrictions, dietary_public )")
    .eq("club_id", clubId);

  const needs = new Set<string>();
  for (const m of data ?? []) {
    const u = m.users as unknown as { dietary_restrictions: string[] | null; dietary_public: boolean | null } | null;
    if (u?.dietary_public) u.dietary_restrictions?.forEach((r) => needs.add(r));
  }
  return Array.from(needs);
}
