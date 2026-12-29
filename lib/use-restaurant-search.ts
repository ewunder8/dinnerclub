import { useEffect, useState } from "react";
import type { PlaceSearchResult } from "@/app/api/places/search/route";

// Google gives a limited number of free searches a month, then charges. So wait
// for a real pause in typing, skip one- and two-letter searches, and never ask
// for the same thing twice.
const PAUSE_MS = 700;
const MIN_LENGTH = 3;

type SearchState = {
  results: PlaceSearchResult[];
  searching: boolean;
  error: string | null;
  /** What was typed for these results, so "nothing found" never shows too early */
  searchedFor: string | null;
};
const IDLE: SearchState = { results: [], searching: false, error: null, searchedFor: null };

// Kept until the page is reloaded. Failed searches aren't stored, so they can be retried.
const pastSearches = new Map<string, PlaceSearchResult[]>();
const searchKey = (query: string, city: string) => `${city}|${query}`.toLowerCase();

/** One search right away, for a name that's already known. Remembers answers the same way. */
export async function findRestaurants(query: string, city: string): Promise<Pick<SearchState, "results" | "error">> {
  const past = pastSearches.get(searchKey(query, city));
  return past ? { results: past, error: null } : searchRestaurants(query, city);
}

async function searchRestaurants(query: string, city: string): Promise<Pick<SearchState, "results" | "error">> {
  try {
    const params = new URLSearchParams({ q: query });
    if (city) params.set("city", city);
    const res = await fetch(`/api/places/search?${params}`);
    if (res.status === 429) return { results: [], error: "Too many searches. Wait a minute, then try again." };
    if (!res.ok) throw new Error(`Search failed: ${res.status}`);

    const places: PlaceSearchResult[] = (await res.json()).places ?? [];
    pastSearches.set(searchKey(query, city), places);
    return { results: places, error: null };
  } catch {
    return { results: [], error: "Restaurant search isn't working right now. Try again later." };
  }
}

/** Restaurant search as you type. Pass an empty query to clear it, e.g. once something is picked. */
export function useRestaurantSearch(input: string, clubCity?: string | null): SearchState {
  const query = input.trim();
  const city = clubCity ?? "";
  const [state, setState] = useState<SearchState>(IDLE);

  useEffect(() => {
    if (query.length < MIN_LENGTH) { setState(IDLE); return; }

    const past = pastSearches.get(searchKey(query, city));
    if (past) { setState({ ...IDLE, results: past, searchedFor: query }); return; }

    let outdated = false;
    const timer = setTimeout(async () => {
      setState((s) => ({ ...s, searching: true }));
      const outcome = await searchRestaurants(query, city);
      if (!outdated) setState({ ...outcome, searching: false, searchedFor: query });
    }, PAUSE_MS);
    return () => { outdated = true; clearTimeout(timer); };
  }, [query, city]);

  return state;
}
