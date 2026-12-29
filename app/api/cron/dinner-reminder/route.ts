import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailReminder } from "@/lib/dinner-emails";
import { isTomorrowInZone } from "@/lib/timezone";

// Constant-time comparison to prevent timing attacks on the cron secret
function isAuthorized(authHeader: string | null): boolean {
  if (!authHeader || !process.env.CRON_SECRET) return false;
  const expected = Buffer.from(`Bearer ${process.env.CRON_SECRET}`);
  const received = Buffer.from(authHeader);
  if (received.length !== expected.length) return false;
  return timingSafeEqual(received, expected);
}

export const dynamic = "force-dynamic";
// Leave room for rate-limited sends
export const maxDuration = 60;

const TWO_DAYS_MS = 48 * 60 * 60 * 1000;

// Runs daily (see vercel.json) and reminds people about dinners happening tomorrow.
export async function GET(request: Request) {
  // Verify the request is from Vercel Cron
  if (!isAuthorized(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // There's no signed-in user here, so RLS would hide every dinner from the normal client
  const supabase = createAdminClient();
  const now = new Date();

  // "Tomorrow" depends on each dinner's time zone, and always falls within the next 48 hours
  const from = now.toISOString();
  const until = new Date(now.getTime() + TWO_DAYS_MS).toISOString();
  const columns = "id, timezone, reservation_datetime, target_date";
  const [booked, open] = await Promise.all([
    supabase.from("dinners").select(columns)
      .eq("status", "confirmed").gt("reservation_datetime", from).lt("reservation_datetime", until),
    // One-offs have a time from the start, even while people can still join
    supabase.from("dinners").select(columns)
      .is("club_id", null).eq("status", "polling").gt("target_date", from).lt("target_date", until),
  ]);

  const error = booked.error ?? open.error;
  if (error) {
    console.error("Dinner reminder: failed to load dinners", error);
    return NextResponse.json({ error: "Failed to load dinners" }, { status: 500 });
  }

  const dinners = [...(booked.data ?? []), ...(open.data ?? [])].filter((d) => isTomorrowInZone((d.reservation_datetime ?? d.target_date)!, d.timezone, now));

  const results = await Promise.allSettled(dinners.map((dinner) => emailReminder(dinner.id)));

  let sent = 0;
  let failed = 0;
  for (const result of results) {
    if (result.status === "fulfilled") {
      sent += result.value.sent;
      failed += result.value.failed;
    } else {
      failed++;
      console.error("Dinner reminder: a dinner's emails failed", result.reason);
    }
  }

  return NextResponse.json({ sent, failed });
}
