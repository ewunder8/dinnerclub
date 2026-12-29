// How a restaurant reads on screen. Kept apart from lib/places.ts, which only runs on the server.

/** Enough of a restaurant to show it in a list and save it */
export type Place = {
  place_id: string;
  name: string;
  address: string | null;
  types?: string[] | null;
  lat?: number | null;
  lng?: number | null;
};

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

/** "14 Pier St, Chicago": the state, zip and country only make it longer */
export function shortAddress(address: string | null): string | null {
  return address?.replace(/,\s*[A-Z]{2}(\s+\d{5}(-\d{4})?)?(,\s*USA)?$/, "") || null;
}

/** "Seafood, 14 Pier St, Chicago" */
export function placeLine({ types, address }: Pick<Place, "types" | "address">): string {
  return [extractCuisineFromTypes(types ?? null), shortAddress(address)].filter(Boolean).join(", ");
}

/** "Seafood, $$$, rated 4.6", leaving out whatever isn't known */
export function placeDetails({ types, price_level, rating }: {
  types: string[] | null; price_level: number | null; rating: number | null;
}): string {
  return [extractCuisineFromTypes(types), formatPriceLevel(price_level), rating && `rated ${rating}`].filter(Boolean).join(", ");
}
