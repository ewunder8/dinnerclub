"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { placeLine, type Place } from "@/lib/place-text";
import { useRestaurantSearch } from "@/lib/use-restaurant-search";

/** What tapping a place does, or says about it */
export type PlaceTag = "Add" | "Added" | "Choose" | "On the list";

type Props = {
  /** Shown until something is typed */
  wishlist: Place[];
  /** Said above them, when they aren't all from the wishlist */
  ideasFrom?: string;
  /** What to do, when there's nothing to show yet */
  hint?: string;
  city: string | null;
  tagFor: (place: Place) => PlaceTag;
  onPick: (place: Place) => void;
};

/** Search for a restaurant, starting from the club's wishlist. Goes inside a tall <Sheet>. */
export default function PlaceFinder({ wishlist, ideasFrom = "From the club wishlist", hint = "Search by name or type of food.", city, tagFor, onPick }: Props) {
  const [query, setQuery] = useState("");
  const { results, error, searchedFor } = useRestaurantSearch(query, city);

  const typed = query.trim();
  const upToDate = searchedFor === typed;
  const places = typed ? results : wishlist;

  const status = () => {
    if (!typed) return wishlist.length > 0 ? ideasFrom : hint;
    if (typed.length < 3) return "Keep typing. It takes three letters.";
    if (!upToDate) return "Searching…";
    if (error) return null;
    if (results.length === 0) return "Nothing found. Try a type of food, like ramen or tacos.";
    return `${results.length} ${results.length === 1 ? "place" : "places"} near ${city || "you"}`;
  };

  return (
    <div className="flex flex-col gap-3">
      <label className="flex items-center gap-2.5 min-h-[56px] rounded-xl border-[1.5px] border-slate bg-white pl-4 pr-2 focus-within:ring-1 focus-within:ring-slate">
        <Search aria-hidden="true" className="w-5 h-5 shrink-0" strokeWidth={2.2} />
        <input
          type="search"
          autoFocus
          aria-label="Search restaurants"
          placeholder="Name or type of food"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // Results load by themselves. Enter would send the form around this with the last place picked
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
          className="flex-1 min-w-0 h-12 bg-transparent text-[17px] text-ink placeholder-ink-faint focus:outline-none"
        />
      </label>

      <p aria-live="polite" className="text-[15px] text-ink-muted">{status()}</p>
      {typed && upToDate && error && <p role="alert" className="text-[15px] text-red-700">{error}</p>}

      <ul className="flex flex-col">
        {places.map((place) => {
          const tag = tagFor(place);
          const listed = tag === "On the list";
          return (
            <li key={place.place_id} className="border-b border-black/8 last:border-0">
              <button
                type="button"
                disabled={listed}
                aria-pressed={tag === "Added" ? true : tag === "Add" ? false : undefined}
                onClick={() => onPick(place)}
                className="w-full min-h-[72px] py-2.5 flex items-center gap-3 text-left enabled:hover:bg-snow transition-colors"
              >
                <span className="flex-1 min-w-0 [overflow-wrap:anywhere]">
                  <span className="block font-bold">{place.name}</span>
                  <span className="block text-sm text-ink-muted">{placeLine(place)}</span>
                </span>
                <span
                  className={`shrink-0 min-w-[74px] rounded-full border-[1.5px] px-3 py-1.5 text-sm font-bold text-center ${
                    listed ? "bg-snow border-snow text-ink-muted" : tag === "Added" ? "bg-slate border-slate text-white" : "bg-white border-slate text-slate"
                  }`}
                >
                  {tag}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
