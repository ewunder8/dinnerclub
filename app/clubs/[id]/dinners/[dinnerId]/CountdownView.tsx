"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import {
  getCountdown,
  formatReservationTime,
  type UrgencyLevel,
} from "@/lib/countdown";
import {
  getReservationShareText,
} from "@/lib/sharing";
import ShareActions from "@/components/ShareActions";
import { getPlatformName, getReservationURL } from "@/lib/reservations";
import {
  buildDinnerCalendarEvent,
  downloadICSFile,
  generateGoogleCalendarURL,
} from "@/lib/calendar";
import { removeRsvp, rsvpDinner } from "./actions";
import UserAvatar from "@/components/UserAvatar";
import type { Dinner, RestaurantCache, RSVP, User } from "@/lib/supabase/database.types";

type RsvpWithUser = RSVP & { users: User };

type Props = {
  dinner: Dinner;
  restaurant: RestaurantCache;
  rsvps: RsvpWithUser[];
  userId: string;
  clubName: string;
  shareUrl: string;
  reservedByName?: string | null;
  hosts?: { userId: string; name: string; email?: string | null; avatarUrl?: string | null }[];
  isCreator?: boolean;
  plusOnesEnabled?: boolean;
  plusOnesMax?: number | null;
};

const URGENCY_STYLES: Record<UrgencyLevel, { banner: string; label: string; sublabel: string }> = {
  far:      { banner: "bg-slate text-white",                   label: "text-white",        sublabel: "text-white/75" },
  soon:     { banner: "bg-slate-light text-white",             label: "text-white",        sublabel: "text-white/80" },
  imminent: { banner: "bg-citrus-dark text-white",             label: "text-white",        sublabel: "text-white/90" },
  past:     { banner: "bg-black/5 border border-black/10",     label: "text-ink",          sublabel: "text-ink-muted" },
};

const PRICE_LABELS: Record<number, string> = { 1: "$", 2: "$$", 3: "$$$", 4: "$$$$" };

export default function CountdownView({ dinner, restaurant, rsvps, userId, clubName, shareUrl, reservedByName, hosts, isCreator, plusOnesEnabled = false, plusOnesMax = null }: Props) {
  const router = useRouter();
  const [rsvpLoading, setRsvpLoading] = useState(false);
  const [rsvpError, setRsvpError] = useState<string | null>(null);
  const [plusOnes, setPlusOnes] = useState(0);
  const [savingPlusOnes, setSavingPlusOnes] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [currentBeliUrl, setCurrentBeliUrl] = useState(restaurant.beli_url ?? "");
  const [editingBeli, setEditingBeli] = useState(false);
  const [beliInput, setBeliInput] = useState(restaurant.beli_url ?? "");
  const [beliSaving, setBeliSaving] = useState(false);
  const [beliError, setBeliError] = useState<string | null>(null);

  const handleSaveBeli = async () => {
    const trimmed = beliInput.trim();
    if (trimmed && !trimmed.startsWith("https://")) {
      setBeliError("Please enter a full web URL starting with https://");
      return;
    }
    setBeliSaving(true);
    setBeliError(null);
    const supabase = createClient();
    const { error } = await supabase
      .from("restaurant_cache")
      .update({ beli_url: trimmed || null })
      .eq("place_id", restaurant.place_id);
    if (error) { setBeliError("Failed to save. Try again."); setBeliSaving(false); return; }
    setCurrentBeliUrl(trimmed);
    setEditingBeli(false);
    setBeliSaving(false);
    router.refresh();
  };

  // Compute countdown + formatted time client-side only — server is UTC, browser is local
  const [countdown, setCountdown] = useState<ReturnType<typeof getCountdown> | null>(null);
  const [formattedTime, setFormattedTime] = useState<string | null>(null);
  useEffect(() => {
    setCountdown(getCountdown(dinner.reservation_datetime!, dinner.timezone));
    setFormattedTime(formatReservationTime(dinner.reservation_datetime!, dinner.timezone));
  }, [dinner.reservation_datetime, dinner.timezone]);

  const styles = countdown ? URGENCY_STYLES[countdown.urgency] : URGENCY_STYLES.far;

  const myRsvp = rsvps.find((r) => r.user_id === userId);
  const goingRsvps = rsvps.filter((r) => r.status === "going");
  const totalAttending = goingRsvps.reduce((sum, r) => sum + 1 + ((r as any).plus_ones ?? 0), 0);
  const maxAllowed = plusOnesMax ?? 10;

  // Sync plus_ones stepper
  useEffect(() => {
    setPlusOnes((myRsvp as any)?.plus_ones ?? 0);
  }, [myRsvp?.id]);

  const handleRsvp = async (status: RSVP["status"]) => {
    if (rsvpLoading) return;
    setRsvpLoading(true);
    setRsvpError(null);
    const result = await rsvpDinner({ dinnerId: dinner.id, status: status as "going" | "not_going" });
    if (result.error) { setRsvpError("Failed to save RSVP. Try again."); setRsvpLoading(false); return; }
    router.refresh();
    setRsvpLoading(false);
  };

  const handleRemoveRsvp = async (targetUserId: string) => {
    const result = await removeRsvp({ dinnerId: dinner.id, targetUserId });
    if (result.error) toast.error(result.error);
    router.refresh();
  };

  const handleSavePlusOnes = useCallback(async () => {
    setSavingPlusOnes(true);
    const result = await rsvpDinner({ dinnerId: dinner.id, status: "going", plus_ones: plusOnes });
    if (result.error) setRsvpError(result.error);
    router.refresh();
    setSavingPlusOnes(false);
  }, [dinner.id, plusOnes, router]);

  const shareMessage = formattedTime
    ? `We're going to ${restaurant.name} on ${formattedTime}! 🎉`
    : `We're going to ${restaurant.name}! 🎉`;

  const reservationUrl =
    dinner.reservation_platform && dinner.reservation_platform !== "other"
      ? getReservationURL({ platform: dinner.reservation_platform })
      : null;

  const calendarEvent = buildDinnerCalendarEvent({
    clubName,
    restaurantName: restaurant.name,
    restaurantAddress: restaurant.address ?? undefined,
    restaurantPhone: restaurant.phone ?? undefined,
    reservationDatetime: new Date(dinner.reservation_datetime!),
    confirmationNumber: dinner.confirmation_number ?? undefined,
    appUrl: typeof window !== "undefined" ? window.location.href : undefined,
  });

  return (
    <div className="flex flex-col gap-5">

      {/* Countdown banner */}
      <div className={cn("rounded-2xl px-6 py-8 text-center overflow-hidden", styles.banner)}>
        {countdown ? (
          <>
            {countdown.daysUntil !== 0 && countdown.daysUntil !== 1 && (
              <p className={cn("text-xs font-bold uppercase tracking-widest mb-3", styles.sublabel)}>
                {countdown.urgency === "past" ? "Dinner was" : "Dinner in"}
              </p>
            )}
            <p className={cn("font-sans text-[clamp(2.25rem,13vw,3.75rem)] font-bold leading-none mb-3", styles.label)}>
              {countdown.label}
            </p>
          </>
        ) : (
          <div className="h-20" />
        )}
        {formattedTime && (
          <p className={cn("text-sm font-semibold", styles.sublabel)}>
            {formattedTime}
          </p>
        )}
      </div>

      {/* Restaurant info */}
      <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-black/5">
          <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">Restaurant</h3>
        </div>
        <div className="p-5">
          <p className="font-sans text-xl font-bold text-ink">{restaurant.name}</p>
          {restaurant.address && (
            <p className="text-sm text-ink-muted mt-1">{restaurant.address}</p>
          )}
          <p className="text-sm text-ink-muted mt-1">
            {[
              restaurant.price_level ? PRICE_LABELS[restaurant.price_level] : null,
              restaurant.rating ? `★ ${restaurant.rating}` : null,
              dinner.party_size ? `Party of ${dinner.party_size}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>

          {/* Map + Beli links */}
          <div className="flex gap-2 mt-4">
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.name)}&query_place_id=${restaurant.place_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 text-center text-xs font-semibold text-ink-muted border border-black/10 px-3 py-2.5 rounded-xl hover:bg-black/5 transition-colors"
            >
              📍 Google Maps
            </a>
            {currentBeliUrl ? (
              <div className="flex-1 flex gap-1">
                <a
                  href={currentBeliUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 text-center text-xs font-semibold text-white px-3 py-2.5 rounded-xl transition-colors hover:opacity-90"
                  style={{ backgroundColor: "#265B5B" }}
                >
                  Beli
                </a>
                <button
                  onClick={() => setEditingBeli(true)}
                  className="text-xs text-ink-muted border border-black/10 px-2.5 py-2.5 rounded-xl hover:bg-black/5 transition-colors"
                  title="Edit Beli link"
                >
                  ✎
                </button>
              </div>
            ) : (
              <button
                onClick={() => setEditingBeli(true)}
                className="flex-1 text-center text-xs font-semibold text-ink-muted border border-black/10 border-dashed px-3 py-2.5 rounded-xl hover:bg-black/5 transition-colors"
              >
                + Add Beli
              </button>
            )}
          </div>

          {/* Beli URL inline edit */}
          {editingBeli && (
            <div className="mt-3 flex flex-col gap-2">
              <input
                type="url"
                placeholder="https://beliapp.com/restaurant/…"
                value={beliInput}
                onChange={(e) => setBeliInput(e.target.value)}
                className="w-full bg-surface border border-slate/20 rounded-xl px-3 py-2 text-sm text-ink placeholder-ink-faint focus:outline-none focus:border-slate transition-colors"
              />
              {beliError && <p className="text-xs text-red-500">{beliError}</p>}
              <div className="flex gap-2">
                <button
                  onClick={handleSaveBeli}
                  disabled={beliSaving}
                  className="flex-1 bg-slate text-white text-xs font-bold py-2 rounded-lg hover:bg-slate-light transition-colors disabled:opacity-40"
                >
                  {beliSaving ? "Saving…" : "Save"}
                </button>
                <button
                  onClick={() => { setEditingBeli(false); setBeliInput(currentBeliUrl); setBeliError(null); }}
                  disabled={beliSaving}
                  className="flex-1 bg-white border border-black/10 text-ink text-xs font-semibold py-2 rounded-lg hover:bg-black/5 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Hosts */}
          {hosts && hosts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-black/5">
              <p className="text-xs text-ink-muted uppercase tracking-wide font-semibold mb-2">Hosted by</p>
              <div className="flex flex-wrap gap-3">
                {hosts.map((h) => (
                  <Link key={h.userId} href={`/users/${h.userId}`} className="flex items-center gap-2 hover:opacity-75 transition-opacity">
                    <UserAvatar name={h.name} email={h.email ?? undefined} avatarUrl={h.avatarUrl ?? undefined} size="sm" />
                    <span className="text-sm font-semibold text-ink">{h.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Booker */}
          {reservedByName && (
            <div className="mt-4 pt-4 border-t border-black/5 flex items-center gap-2">
              <span className="text-base">👑</span>
              <p className="text-sm text-ink-muted">
                Reserved by <span className="font-semibold text-ink">{reservedByName}</span>
              </p>
            </div>
          )}

          {/* Reservation platform */}
          {dinner.reservation_platform && (
            <div className="mt-4 pt-4 border-t border-black/5 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-ink-muted">Reserved via</p>
                <p className="font-semibold text-ink text-sm">
                  {getPlatformName(dinner.reservation_platform)}
                  {dinner.confirmation_number && (
                    <span className="text-ink-muted font-normal ml-2">
                      #{dinner.confirmation_number}
                    </span>
                  )}
                </p>
              </div>
              {reservationUrl && (
                <a
                  href={reservationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-ink-muted border border-black/10 px-3 py-2.5 rounded-xl hover:bg-black/5 transition-colors"
                >
                  Open {getPlatformName(dinner.reservation_platform)} →
                </a>
              )}
            </div>
          )}
        </div>
      </section>

      {/* RSVP */}
      <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-black/5 flex items-center justify-between">
          <h3 className="text-xs font-bold text-ink-muted uppercase tracking-widest">
            Who&apos;s coming · {goingRsvps.length} going
            {plusOnesEnabled && totalAttending > goingRsvps.length && (
              <span className="ml-1 font-normal normal-case">({totalAttending} attending)</span>
            )}
          </h3>
        </div>
        <div className="p-5">
          {/* RSVP buttons */}
          <div className="flex gap-2 mb-5">
            {(["going", "not_going"] as const).map((s) => (
              <button
                key={s}
                onClick={() => handleRsvp(s)}
                disabled={rsvpLoading}
                className={cn(
                  "flex-1 text-sm font-semibold py-3 rounded-xl border transition-all disabled:opacity-40",
                  myRsvp?.status === s
                    ? s === "going"
                      ? "bg-green-100 text-green-700 border-green-300"
                      : "bg-black/8 text-ink border-black/20"
                    : "bg-surface text-ink-muted border-black/10 hover:bg-black/5"
                )}
              >
                {s === "going" ? "✓ Going" : "Can't make it"}
              </button>
            ))}
          </div>

          {rsvpError && <p className="text-red-500 text-xs mb-3">{rsvpError}</p>}

          {/* Plus ones stepper */}
          {plusOnesEnabled && myRsvp?.status === "going" && (
            <div className="flex items-center gap-3 mb-5 pb-5 border-b border-black/5">
              <span className="text-xs text-ink-muted shrink-0">Bringing guests?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPlusOnes((n) => Math.max(0, n - 1))}
                  disabled={plusOnes === 0}
                  className="w-7 h-7 rounded-lg border border-black/15 text-ink-muted hover:bg-black/5 transition-colors disabled:opacity-30 text-base leading-none flex items-center justify-center"
                >
                  −
                </button>
                <span className="text-sm font-semibold text-ink w-4 text-center">{plusOnes}</span>
                <button
                  type="button"
                  onClick={() => setPlusOnes((n) => Math.min(maxAllowed, n + 1))}
                  disabled={plusOnes >= maxAllowed}
                  className="w-7 h-7 rounded-lg border border-black/15 text-ink-muted hover:bg-black/5 transition-colors disabled:opacity-30 text-base leading-none flex items-center justify-center"
                >
                  +
                </button>
              </div>
              {plusOnes !== ((myRsvp as any)?.plus_ones ?? 0) && (
                <button
                  type="button"
                  onClick={handleSavePlusOnes}
                  disabled={savingPlusOnes}
                  className="ml-auto text-xs font-semibold text-white bg-slate px-3 py-1.5 rounded-lg hover:bg-slate-light transition-colors disabled:opacity-40"
                >
                  {savingPlusOnes ? "…" : "Save"}
                </button>
              )}
            </div>
          )}

          {goingRsvps.length === 0 ? (
            <p className="text-sm text-ink-muted">No RSVPs yet — be the first!</p>
          ) : (
            <div className="flex flex-col gap-2">
              {goingRsvps.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-3"
                >
                  <a href={`/users/${r.user_id}`} className="flex items-center gap-3 hover:opacity-75 transition-opacity min-w-0">
                    <UserAvatar name={r.users.name} email={r.users.email} avatarUrl={(r.users as any).avatar_url} size="sm" />
                    <span className="text-sm font-medium text-ink">
                      {r.users.name || r.users.email.split("@")[0]}
                    </span>
                    {plusOnesEnabled && (r as any).plus_ones > 0 && (
                      <span className="text-xs text-ink-muted">+{(r as any).plus_ones}</span>
                    )}
                  </a>
                  {r.user_id === userId && (
                    <span className="text-xs text-ink-muted bg-black/5 px-2 py-0.5 rounded-full">you</span>
                  )}
                  {isCreator && r.user_id !== userId && (
                    <button
                      type="button"
                      onClick={() => handleRemoveRsvp(r.user_id)}
                      className="ml-auto text-xs text-ink-muted hover:text-red-500 transition-colors"
                      title="Remove RSVP"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Share Details */}
      <section className="bg-white border border-black/8 rounded-2xl overflow-hidden">
        <div className="p-5">
          <ShareActions message={shareMessage} url={shareUrl} />
        </div>
      </section>

      {/* Action buttons */}
      <div className="flex flex-col gap-3">

        {/* Add to Calendar */}
        <div>
          <button
            onClick={() => setCalendarOpen((o) => !o)}
            className="w-full bg-white border border-black/10 text-ink font-semibold py-4 rounded-xl hover:border-black/25 transition-colors text-sm"
          >
            Add to Calendar
          </button>
          {calendarOpen && (
            <div className="mt-2 bg-white border border-black/8 rounded-2xl p-4 flex flex-col gap-2">
              <a
                href={generateGoogleCalendarURL(calendarEvent)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-left text-sm font-semibold text-ink hover:text-citrus-dark transition-colors px-2 py-1.5"
              >
                Google Calendar
              </a>
              <button
                onClick={() => { downloadICSFile(calendarEvent); setCalendarOpen(false); }}
                className="text-left text-sm font-semibold text-ink hover:text-citrus-dark transition-colors px-2 py-1.5"
              >
                Apple / Outlook (.ics)
              </button>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
