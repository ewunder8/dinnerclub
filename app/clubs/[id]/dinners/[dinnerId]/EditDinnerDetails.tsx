"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { Calendar, Pencil, Search } from "lucide-react";
import { FOOD_EMOJIS } from "@/lib/emojis";
import { createClient } from "@/lib/supabase/client";
import { updateDinnerDetails, addCohost, removeCohost } from "./actions";
import { browserTimeZone, formatInZone, isoToZonedInput, validTimeZone, zonedTimeToIso } from "@/lib/timezone";

type CoHost = { userId: string; name: string };

type Restaurant = {
  place_id: string;
  name: string;
  address: string | null;
  price_level: number | null;
  rating: number | null;
};

type Props = {
  dinnerId: string;
  initial: {
    title: string | null;
    targetDate: string | null;
    timezone?: string | null; // one-off only
  };
  cohosts?: CoHost[];
  eligibleCohostMembers?: CoHost[];
  // One-off only
  isOneOff?: boolean;
  showEmojiPicker?: boolean;
  initialEmoji?: string | null;
  initialRestaurant?: { place_id: string; name: string } | null;
  initialBeliUrl?: string | null;
  userCity?: string | null;
  // Plus ones
  initialPlusOnesEnabled?: boolean;
  initialPlusOnesMax?: number | null;
  // Page-based editing
  editUrl?: string;   // if set, button links to this URL instead of expanding inline
  standalone?: boolean; // render form directly (for edit pages)
  backUrl?: string;   // where to navigate after save in standalone mode
};

/** Input value for the stored date: a plain day for club dinners, a time in `timeZone` for one-offs. */
function toInputValue(iso: string | null, isOneOff: boolean, timeZone: string | null): string {
  if (!iso) return "";
  if (!isOneOff) return isoToZonedInput(iso, "UTC").slice(0, 10);
  return timeZone ? isoToZonedInput(iso, timeZone) : "";
}

export default function EditDinnerDetails({
  dinnerId,
  initial,
  cohosts = [],
  eligibleCohostMembers = [],
  isOneOff = false,
  showEmojiPicker = false,
  initialEmoji = null,
  initialRestaurant = null,
  initialBeliUrl = null,
  userCity = null,
  initialPlusOnesEnabled = false,
  initialPlusOnesMax = null,
  editUrl,
  standalone = false,
  backUrl = "/",
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [title, setTitle] = useState(initial.title ?? "");
  // One-off times are edited in the dinner's zone. Older dinners have none saved, so use
  // the viewer's, which is only known once mounted.
  const [timeZone, setTimeZone] = useState(validTimeZone(initial.timezone));
  const [targetDate, setTargetDate] = useState(toInputValue(initial.targetDate, isOneOff, timeZone));
  const [emoji, setEmoji] = useState(initialEmoji ?? "🍽️");
  const [plusOnesEnabled, setPlusOnesEnabled] = useState(initialPlusOnesEnabled);
  const [plusOnesMax, setPlusOnesMax] = useState<number | null>(initialPlusOnesMax);
  const [restaurant, setRestaurant] = useState<{ place_id: string; name: string } | null>(initialRestaurant ?? null);
  const [beliUrl, setBeliUrl] = useState(initialBeliUrl ?? "");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Restaurant[]>([]);
  const [searching, setSearching] = useState(false);

  const [cohostLoading, setCohostLoading] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targetDateRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (timeZone) return;
    const viewerZone = browserTimeZone();
    setTimeZone(viewerZone);
    if (isOneOff) setTargetDate(toInputValue(initial.targetDate, true, viewerZone));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced restaurant search
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults([]); return; }
    const t = setTimeout(async () => {
      setSearching(true);
      try {
        const params = new URLSearchParams({ q: searchQuery });
      if (userCity) params.set("city", userCity);
      const res = await fetch(`/api/places/search?${params}`);
        const json = await res.json();
        setSearchResults(json.places ?? []);
      } catch { /* non-fatal */ }
      finally { setSearching(false); }
    }, 400);
    return () => clearTimeout(t);
  }, [searchQuery]);

  function selectRestaurant(r: Restaurant) {
    setRestaurant({ place_id: r.place_id, name: r.name });
    setSearchQuery("");
    setSearchResults([]);
  }

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    // For one-off: ensure new restaurant is in cache before updating
    if (isOneOff && restaurant && restaurant.place_id !== initialRestaurant?.place_id) {
      await fetch(`/api/places/details?id=${encodeURIComponent(restaurant.place_id)}`);
    }

    const result = await updateDinnerDetails({
      dinnerId,
      title: title.trim() || null,
      cuisine: null,
      price: null,
      vibe: null,
      neighborhood: null,
      ...(isOneOff && targetDate
        ? { targetDate: zonedTimeToIso(targetDate, timeZone ?? browserTimeZone()), timezone: timeZone ?? browserTimeZone() }
        : { targetDate: targetDate || null }),
      pollClosesAt: null,
      ...(isOneOff ? { emoji: emoji || null } : {}),
      ...(isOneOff && restaurant ? { winningRestaurantPlaceId: restaurant.place_id } : {}),
      plusOnesEnabled,
      plusOnesMax: plusOnesEnabled ? (plusOnesMax ?? null) : null,
    });
    if (result.error) {
      setError(result.error);
      setSaving(false);
      return;
    }

    // Update Beli URL on the restaurant cache row if changed
    const currentPlaceId = restaurant?.place_id ?? initialRestaurant?.place_id;
    if (isOneOff && currentPlaceId && beliUrl !== (initialBeliUrl ?? "")) {
      const supabase = createClient();
      await supabase.from("restaurant_cache")
        .update({ beli_url: beliUrl.trim() || null })
        .eq("place_id", currentPlaceId);
    }

    if (standalone) {
      router.push(backUrl);
    } else {
      setOpen(false);
      router.refresh();
    }
    setSaving(false);
  };

  const handleAddCohost = async (userId: string) => {
    setCohostLoading(userId);
    const result = await addCohost({ dinnerId, userId });
    if (!result.error) router.refresh();
    setCohostLoading(null);
  };

  const handleRemoveCohost = async (userId: string) => {
    setCohostLoading(userId);
    const result = await removeCohost({ dinnerId, userId });
    if (!result.error) router.refresh();
    setCohostLoading(null);
  };

  const showCohostSection = cohosts.length > 0 || eligibleCohostMembers.length > 0;

  // Link to edit page
  if (editUrl && !standalone) {
    return (
      <Link
        href={editUrl}
        className="inline-flex items-center gap-1.5 border border-slate/40 text-slate px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate/5 transition-colors"
        aria-label="Edit details"
      >
        <Pencil className="w-3 h-3" />
        Edit
      </Link>
    );
  }

  // Inline toggle (legacy / fallback)
  if (!standalone && !open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 border border-slate/40 text-slate px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-slate/5 transition-colors"
        aria-label="Edit details"
      >
        <Pencil className="w-3 h-3" />
        Edit
      </button>
    );
  }

  return (
    <div className={standalone ? "flex flex-col gap-4" : "mt-4 bg-white border border-black/8 rounded-2xl p-5 flex flex-col gap-4"}>
      {!standalone && (
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">Edit dinner details</p>
          <button onClick={() => setOpen(false)} className="text-ink-muted hover:text-ink text-lg leading-none">×</button>
        </div>
      )}

      {/* Emoji picker — one-off only, and only when explicitly enabled */}
      {isOneOff && showEmojiPicker && (
        <div>
          <label className="block text-xs font-semibold text-ink-muted mb-2">Emoji</label>
          <div className="grid grid-cols-8 gap-1.5">
            {FOOD_EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => setEmoji(e)}
                className={cn(
                  "w-9 h-9 rounded-lg text-lg flex items-center justify-center transition-all",
                  emoji === e
                    ? "bg-citrus/15 ring-2 ring-citrus-dark scale-110"
                    : "bg-white border border-black/8 hover:border-slate/30"
                )}
              >
                {e}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-ink-muted mb-1.5">Dinner name</label>
        <input
          type="text"
          placeholder="e.g. Birthday dinner, Anniversary"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors text-sm"
        />
      </div>

      {/* Restaurant search — one-off only */}
      {isOneOff && (
        <div>
          <label className="block text-xs font-semibold text-ink-muted mb-1.5">Restaurant</label>
          {restaurant && (
            <div className="flex items-center justify-between bg-citrus/8 border border-citrus/20 rounded-xl px-4 py-2.5 mb-2">
              <p className="text-sm font-medium text-ink">{restaurant.name}</p>
              <button type="button" onClick={() => setRestaurant(null)} className="text-ink-muted hover:text-ink text-base leading-none ml-2">×</button>
            </div>
          )}
          <div className="relative">
            <div className="flex items-center gap-2 bg-surface border border-slate/20 rounded-xl px-4 py-3 focus-within:border-slate transition-colors">
              <Search className="w-4 h-4 text-ink-muted shrink-0" />
              <input
                type="text"
                placeholder={restaurant ? "Search to change…" : "Search restaurants…"}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="flex-1 bg-transparent text-ink text-sm outline-none placeholder-ink-faint"
              />
              {searching && <div className="w-4 h-4 border-2 border-ink-muted/30 border-t-ink-muted rounded-full animate-spin shrink-0" />}
            </div>
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-black/10 rounded-xl shadow-lg overflow-hidden z-10">
                {searchResults.slice(0, 5).map((r) => (
                  <button
                    key={r.place_id}
                    type="button"
                    onClick={() => selectRestaurant(r)}
                    className="w-full flex flex-col px-4 py-3 text-left hover:bg-black/5 transition-colors border-b border-black/5 last:border-0"
                  >
                    <span className="text-sm font-semibold text-ink">{r.name}</span>
                    {r.address && <span className="text-xs text-ink-muted mt-0.5">{r.address}</span>}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Beli URL — one-off only, shown when a restaurant is selected */}
      {isOneOff && (restaurant ?? initialRestaurant) && (
        <div>
          <label className="block text-xs font-semibold text-ink-muted mb-1.5">
            Beli URL <span className="font-normal text-ink-faint">(optional)</span>
          </label>
          <input
            type="url"
            placeholder="https://beliapp.com/restaurant/…"
            value={beliUrl}
            onChange={(e) => setBeliUrl(e.target.value)}
            className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors text-sm"
          />
        </div>
      )}

      {/* Target date / datetime */}
      <div>
        <label className="block text-xs font-semibold text-ink-muted mb-1.5">
          {isOneOff ? "Date & time" : "Target date"}
        </label>
        <div className="w-full flex items-center bg-surface border border-slate/20 rounded-xl hover:border-slate transition-colors">
          <button
            type="button"
            onClick={() => targetDateRef.current?.showPicker()}
            className="flex-1 min-w-0 flex items-center gap-3 px-4 py-3 text-left"
          >
            <Calendar className="w-4 h-4 text-ink-muted shrink-0" />
            <span className={cn("text-sm", targetDate ? "text-ink" : "text-ink-faint")}>
              {targetDate
                ? formatInZone(isOneOff ? `${targetDate}Z` : targetDate, "UTC", {
                    month: "short", day: "numeric", year: "numeric",
                    ...(isOneOff ? { hour: "numeric", minute: "2-digit" } : {}),
                  })
                : isOneOff ? "Pick a date & time" : "Pick a date"}
            </span>
          </button>
          {targetDate && (
            <button
              type="button"
              onClick={() => setTargetDate("")}
              aria-label="Clear date"
              className="px-4 py-3 text-ink-muted hover:text-ink text-base leading-none"
            >×</button>
          )}
        </div>
        <input ref={targetDateRef} type={isOneOff ? "datetime-local" : "date"} value={targetDate} onChange={(e) => setTargetDate(e.target.value)} className="sr-only" />
      </div>

      {/* Cohosts */}
      {showCohostSection && (
        <div>
          <label className="block text-xs font-semibold text-ink-muted mb-2">Cohosts</label>
          <div className="flex flex-col gap-2">
            {cohosts.map((c) => (
              <div key={c.userId} className="flex items-center justify-between py-2 px-3 bg-black/3 rounded-xl">
                <span className="text-sm text-ink">{c.name}</span>
                <button
                  onClick={() => handleRemoveCohost(c.userId)}
                  disabled={cohostLoading === c.userId}
                  className="text-xs text-ink-muted hover:text-red-500 transition-colors disabled:opacity-40"
                >
                  {cohostLoading === c.userId ? "…" : "Remove"}
                </button>
              </div>
            ))}
            {eligibleCohostMembers.map((m) => (
              <button
                key={m.userId}
                onClick={() => handleAddCohost(m.userId)}
                disabled={cohostLoading === m.userId}
                className="flex items-center justify-between py-2 px-3 rounded-xl border border-black/8 hover:border-slate/30 hover:bg-black/3 transition-colors disabled:opacity-40"
              >
                <span className="text-sm text-ink">{m.name}</span>
                <span className="text-xs text-citrus-dark font-semibold">
                  {cohostLoading === m.userId ? "…" : "+ Add"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Plus ones */}
      <div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <label className="block text-xs font-semibold text-ink-muted mb-0.5">Allow plus ones</label>
            <p className="text-xs text-ink-faint">Guests can bring additional people</p>
          </div>
          <button
            type="button"
            onClick={() => setPlusOnesEnabled((e) => !e)}
            className={cn(
              "relative w-11 h-6 rounded-full transition-colors shrink-0",
              plusOnesEnabled ? "bg-slate" : "bg-black/20"
            )}
          >
            <span className={cn(
              "absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-transform",
              plusOnesEnabled ? "translate-x-5" : "translate-x-0"
            )} />
          </button>
        </div>
        {plusOnesEnabled && (
          <div className="mt-3">
            <label className="block text-xs font-semibold text-ink-muted mb-1.5">
              Max per person <span className="font-normal">(optional)</span>
            </label>
            <input
              type="number"
              min={1}
              max={10}
              placeholder="Unlimited"
              value={plusOnesMax ?? ""}
              onChange={(e) => setPlusOnesMax(e.target.value ? Math.max(1, parseInt(e.target.value)) : null)}
              className="w-full bg-surface border border-slate/20 rounded-xl px-4 py-3 text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors text-sm"
            />
          </div>
        )}
      </div>

      {error && <p className="text-red-500 text-xs">{error}</p>}

      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-slate text-white font-bold py-3 rounded-xl hover:bg-slate-light transition-colors disabled:opacity-40 text-sm"
      >
        {saving ? "Saving…" : "Save changes →"}
      </button>
    </div>
  );
}
