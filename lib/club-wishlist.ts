import type { createClient } from "@/lib/supabase/server";
import type { Place } from "@/lib/place-text";

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/** A club's saved places, newest first */
export async function loadWishlist(supabase: ServerClient, clubId: string): Promise<Place[]> {
  const { data: rows } = await supabase
    .from("club_wishlist")
    .select("place_id")
    .eq("club_id", clubId)
    .order("created_at", { ascending: false });
  const ids = (rows ?? []).map((r) => r.place_id);
  if (ids.length === 0) return [];

  const { data } = await supabase.from("restaurant_cache").select("place_id, name, address, types").in("place_id", ids);
  const places = new Map((data ?? []).map((p) => [p.place_id, p]));
  return ids.flatMap((id) => places.get(id) ?? []);
}
