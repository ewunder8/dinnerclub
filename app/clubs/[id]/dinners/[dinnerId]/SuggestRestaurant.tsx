"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useRestaurantSearch } from "@/lib/use-restaurant-search";
import { saveRestaurant } from "@/lib/restaurant-cache";
import type { PlaceSearchResult } from "@/app/api/places/search/route";

type WishlistItem = {
  place_id: string;
  name: string;
  address: string | null;
};

type Props = {
  dinnerId: string;
  wishlist?: WishlistItem[];
  clubCity?: string | null;
};

export default function SuggestRestaurant({ dinnerId, wishlist = [], clubCity }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<PlaceSearchResult | null>(null);
  const [note, setNote] = useState("");
  const [beliUrl, setBeliUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { results, searching, error: searchError } = useRestaurantSearch(selected ? "" : query, clubCity);

  const handleSelect = (place: PlaceSearchResult) => {
    setSelected(place);
    setQuery(place.name);
  };

  const handleSelectFromWishlist = (item: WishlistItem) => {
    setSelected({ place_id: item.place_id, name: item.name, address: item.address, lat: null, lng: null, types: null });
    setQuery(item.name);
  };

  const handleClear = () => {
    setSelected(null);
    setQuery("");
    setNote("");
    setBeliUrl("");
    setError(null);
  };

  const cleanBeliUrl = (raw: string): string | null => {
    try {
      const url = new URL(raw.trim());
      if (url.hostname !== "beliapp.co") return null;
      return `${url.origin}${url.pathname}`;
    } catch {
      return null;
    }
  };

  const handleSubmit = async () => {
    if (!selected) return;
    setSubmitting(true);
    setError(null);

    const parsedBeliUrl = beliUrl.trim() ? cleanBeliUrl(beliUrl) : null;
    if (beliUrl.trim() && !parsedBeliUrl) {
      setError("Beli link doesn't look right — paste the full beliapp.co URL.");
      setSubmitting(false);
      return;
    }

    const supabase = createClient();

    const { error: cacheError } = await saveRestaurant(supabase, selected, parsedBeliUrl);

    if (cacheError) {
      setError(`Cache error: ${cacheError}`);
      setSubmitting(false);
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Not authenticated."); setSubmitting(false); return; }

    const { data: existing } = await supabase
      .from("poll_options")
      .select("id")
      .eq("dinner_id", dinnerId)
      .eq("place_id", selected.place_id)
      .is("removed_at", null)
      .limit(1);
    if (existing?.length) {
      setError("That restaurant is already on the list.");
      setSubmitting(false);
      return;
    }

    const { error: optionError } = await supabase.from("poll_options").insert({
      dinner_id: dinnerId,
      place_id: selected.place_id,
      suggested_by: user.id,
      note: note.trim() || null,
      removed_by: null,
      removed_at: null,
    });

    if (optionError) {
      setError("Failed to add suggestion. Try again.");
      setSubmitting(false);
      return;
    }

    setSubmitting(false);
    handleClear();
    router.refresh();
  };

  return (
    <div className="bg-white border border-black/8 rounded-2xl p-5 flex flex-col gap-4">

      {/* Wishlist quick-add */}
      {wishlist.length > 0 && !selected && (
        <>
          <div className="flex flex-col gap-1">
            {wishlist.map((item) => (
              <button
                key={item.place_id}
                onClick={() => handleSelectFromWishlist(item)}
                className="flex items-center justify-between px-3 py-2.5 rounded-xl border border-black/8 hover:border-citrus/40 hover:bg-citrus/5 transition-colors text-left"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-ink text-sm truncate">{item.name}</p>
                  {item.address && <p className="text-xs text-ink-muted truncate mt-0.5">{item.address.replace(/, USA$/, "")}</p>}
                </div>
                <span className="text-xs font-semibold text-citrus-dark shrink-0 ml-3">+ Add</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-black/8" />
            <span className="text-xs text-ink-faint">or search</span>
            <div className="flex-1 h-px bg-black/8" />
          </div>
        </>
      )}

      {/* Search input */}
      {!selected && (
        <div className="relative">
          <input
            type="text"
            placeholder="Search restaurants…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors"
          />
          {searching && (
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs text-ink-muted">…</span>
          )}
          {results.length > 0 && (
            <div className="absolute z-10 top-full left-0 right-0 mt-1 bg-white border border-black/10 rounded-xl shadow-lg overflow-hidden">
              {results.map((place) => (
                <button
                  key={place.place_id}
                  onClick={() => handleSelect(place)}
                  className="w-full text-left px-4 py-3 hover:bg-surface transition-colors border-b border-black/5 last:border-0"
                >
                  <p className="font-semibold text-ink text-sm">{place.name}</p>
                  {place.address && <p className="text-xs text-ink-muted truncate mt-0.5">{place.address}</p>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {searchError && <p className="text-red-500 text-sm">{searchError}</p>}

      {/* Selected restaurant */}
      {selected && (
        <div className="bg-green-50 border border-green-300 rounded-xl px-4 py-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-ink text-sm">{selected.name}</p>
            {selected.address && <p className="text-xs text-ink-muted mt-0.5">{selected.address}</p>}
          </div>
          <button onClick={handleClear} className="text-ink-muted hover:text-ink text-lg leading-none shrink-0">×</button>
        </div>
      )}

      {selected && (
        <input
          type="text"
          placeholder="Add a note — why here? (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={200}
          className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors text-sm"
        />
      )}

      {selected && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-ink">
            Beli link <span className="text-ink-muted font-normal">(optional)</span>
          </label>
          <input
            type="url"
            placeholder="https://beliapp.co/…"
            value={beliUrl}
            onChange={(e) => setBeliUrl(e.target.value)}
            className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors text-sm"
          />
          <p className="text-xs text-ink-muted leading-relaxed">
            In Beli, find this restaurant → tap <span className="font-semibold">Share</span> → copy the link → paste it here.
          </p>
        </div>
      )}

      {error && <p className="text-red-500 text-sm">{error}</p>}

      {selected && (
        <button
          onClick={handleSubmit}
          disabled={submitting}
          className="w-full bg-slate text-white font-bold py-3 rounded-xl hover:bg-slate-light transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-sm"
        >
          {submitting ? "Adding…" : "Add to poll →"}
        </button>
      )}
    </div>
  );
}
