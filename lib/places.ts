// ============================================================
// Google Places API Helper
// All Places API calls go through here.
// Results are cached in Supabase restaurant_cache table.
// ============================================================

import { createClient } from "@/lib/supabase/server";
import type { Json, RestaurantCache } from "@/lib/supabase/database.types";

const PLACES_API_BASE = "https://places.googleapis.com/v1";
const CACHE_TTL_HOURS = 48;

// Google bills a request at the rate of its most expensive field. Leaving price and
// rating out of searches makes the free monthly allowance 5,000 instead of 1,000.
// (each field needs "places." prefix)
const SEARCH_FIELD_MASK = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "types",
].map((f) => `places.${f}`).join(",");

// Fields for full place detail lookups (no prefix — single place endpoint).
// Only what normalizePlaceData saves.
const DETAIL_FIELDS = [
  "id",
  "displayName",
  "formattedAddress",
  "location",
  "nationalPhoneNumber",
  "websiteUri",
  "priceLevel",
  "rating",
  "currentOpeningHours",
  "types",
].join(",");

// Search restaurants near a location
export async function searchNearbyRestaurants(
  lat: number,
  lng: number,
  radiusMeters = 5000
) {
  const response = await fetch(`${PLACES_API_BASE}/places:searchNearby`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY!,
      "X-Goog-FieldMask": SEARCH_FIELD_MASK,
    },
    body: JSON.stringify({
      includedTypes: ["restaurant"],
      maxResultCount: 20,
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lng },
          radius: radiusMeters,
        },
      },
    }),
  });

  const data = await response.json();
  return data.places || [];
}

// Autocomplete — fast type-ahead suggestions (name + address only)
export async function autocompleteRestaurants(input: string) {
  const response = await fetch(`${PLACES_API_BASE}/places:autocomplete`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY!,
    },
    body: JSON.stringify({
      input,
      includedPrimaryTypes: ["restaurant", "food", "cafe", "bar"],
    }),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message ?? `Places API error ${response.status}`);
  }
  return (data.suggestions ?? []) as {
    placePrediction: {
      placeId: string;
      structuredFormat: {
        mainText: { text: string };
        secondaryText?: { text: string };
      };
    };
  }[];
}

// Text search — powers the Discover search bar
export async function searchRestaurantsByText(
  query: string,
  locationBias?: { lat: number; lng: number }
) {
  const body: Record<string, unknown> = {
    textQuery: query,
    includedType: "restaurant",
    pageSize: 10,
  };

  if (locationBias) {
    body.locationBias = {
      circle: {
        center: { latitude: locationBias.lat, longitude: locationBias.lng },
        radius: 10000,
      },
    };
  }

  const response = await fetch(`${PLACES_API_BASE}/places:searchText`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY!,
      "X-Goog-FieldMask": SEARCH_FIELD_MASK,
    },
    body: JSON.stringify(body),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message ?? `Places API error ${response.status}`);
  }
  return data.places || [];
}

// Get full place details by Place ID
// Checks cache first — only calls Google if stale
export async function getPlaceDetails(placeId: string): Promise<RestaurantCache | null> {
  const supabase = await createClient();

  // Check cache first
  const { data: cached } = await supabase
    .from("restaurant_cache")
    .select("*")
    .eq("place_id", placeId)
    .single();

  if (cached) {
    const cachedAt = new Date(cached.cached_at);
    const hoursSinceCached = (Date.now() - cachedAt.getTime()) / (1000 * 60 * 60);

    // Return cached data if fresh
    if (hoursSinceCached < CACHE_TTL_HOURS) {
      return cached;
    }
  }

  // Fetch fresh from Google
  const response = await fetch(
    `${PLACES_API_BASE}/places/${placeId}?fields=${DETAIL_FIELDS}`,
    {
      headers: {
        "X-Goog-Api-Key": process.env.GOOGLE_PLACES_API_KEY!,
      },
    }
  );

  if (!response.ok) return cached || null;

  const place = await response.json();

  // Leave out anything Google didn't supply, so a refresh never blanks saved
  // details or the user-entered beli_url. Keyed by the id we asked for: Google
  // can answer with a newer one.
  const details = Object.fromEntries(
    Object.entries(normalizePlaceData(place)).filter(([, value]) => value !== null && value !== "")
  ) as Partial<RestaurantCache>;

  const { data: saved, error } = await supabase
    .from("restaurant_cache")
    .upsert({
      ...details,
      place_id: placeId,
      name: details.name ?? cached?.name ?? "",
      cached_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) console.error("restaurant_cache save failed:", error.message);

  return saved ?? cached ?? null;
}

// Normalize Google Places API response to our schema.
// Only the columns Google supplies — the rest are never overwritten.
function normalizePlaceData(place: Record<string, unknown>) {
  const location = place.location as { latitude: number; longitude: number } | undefined;
  const displayName = place.displayName as { text: string } | undefined;

  return {
    name: displayName?.text || "",
    address: place.formattedAddress as string || null,
    lat: location?.latitude || null,
    lng: location?.longitude || null,
    phone: place.nationalPhoneNumber as string || null,
    website: place.websiteUri as string || null,
    price_level: parsePriceLevel(place.priceLevel as string),
    rating: place.rating as number || null,
    hours: (place.currentOpeningHours as Json) ?? null,
    types: (place.types as string[]) ?? null,
  };
}

// Convert Google's price level string to 1-4 number
function parsePriceLevel(level: string | undefined): number | null {
  const map: Record<string, number> = {
    PRICE_LEVEL_INEXPENSIVE: 1,
    PRICE_LEVEL_MODERATE: 2,
    PRICE_LEVEL_EXPENSIVE: 3,
    PRICE_LEVEL_VERY_EXPENSIVE: 4,
  };
  return level ? (map[level] || null) : null;
}

// Format price level as $ symbols
export function formatPriceLevel(level: number | null): string {
  if (!level) return "";
  return "$".repeat(level);
}

// Generic / non-cuisine types to skip when extracting cuisine
const GENERIC_TYPES = new Set([
  "restaurant", "food", "point_of_interest", "establishment",
  "meal_takeaway", "meal_delivery", "bar", "cafe", "bakery",
]);

// Overrides for types that don't cleanly convert via the default rule
const CUISINE_OVERRIDES: Record<string, string> = {
  steak_house: "Steakhouse",
  bar_and_grill: "Bar & Grill",
  seafood_restaurant: "Seafood",
  sushi_restaurant: "Sushi",
  pizza_restaurant: "Pizza",
  burger_restaurant: "Burgers",
  sandwich_shop: "Sandwiches",
};

// Extract a human-readable cuisine name from Google Places types array
export function extractCuisineFromTypes(types: string[] | null): string | null {
  if (!types || types.length === 0) return null;

  for (const type of types) {
    if (CUISINE_OVERRIDES[type]) return CUISINE_OVERRIDES[type];
  }

  for (const type of types) {
    if (!GENERIC_TYPES.has(type)) {
      return type
        .replace(/_restaurant$/, "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
  }

  return null;
}
