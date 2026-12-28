import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type PickedRestaurant = {
  place_id: string;
  name: string;
  address: string | null;
  lat?: number | null;
  lng?: number | null;
  price_level?: number | null;
  rating?: number | null;
  types?: string[] | null;
};

// Make sure a restaurant picked in the browser has a restaurant_cache row.
// Search results only have some of the details, so this never touches an
// existing row, then asks the server to fill in the rest from Google.
export async function saveRestaurant(
  supabase: SupabaseClient<Database>,
  restaurant: PickedRestaurant,
  beliUrl?: string | null
): Promise<{ error?: string }> {
  const { place_id, name, address, lat, lng, price_level, rating, types } = restaurant;

  const { error } = await supabase.from("restaurant_cache").upsert(
    {
      place_id, name, address, lat, lng, price_level, rating, types,
      // Partial data is stale from the start, so the next lookup completes it
      cached_at: new Date(0).toISOString(),
    },
    { onConflict: "place_id", ignoreDuplicates: true }
  );
  if (error) return { error: error.message };

  if (beliUrl) {
    await supabase.from("restaurant_cache").update({ beli_url: beliUrl }).eq("place_id", place_id);
  }

  // No await: the rest of the details can arrive later
  fetch(`/api/places/details?id=${encodeURIComponent(place_id)}`, { keepalive: true }).catch(() => {});

  return {};
}
