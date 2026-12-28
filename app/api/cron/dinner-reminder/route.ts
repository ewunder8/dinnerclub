import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendDinnerReminder } from "@/lib/email";
import { generateUnsubscribeUrl } from "@/lib/unsubscribe";
import { formatInZone, isTomorrowInZone } from "@/lib/timezone";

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
  const { data: candidates, error } = await supabase
    .from("dinners")
    .select("id, club_id, reservation_datetime, timezone, winning_restaurant_place_id")
    .eq("status", "confirmed")
    .gt("reservation_datetime", now.toISOString())
    .lt("reservation_datetime", new Date(now.getTime() + TWO_DAYS_MS).toISOString());

  if (error) {
    console.error("Dinner reminder: failed to load dinners", error);
    return NextResponse.json({ error: "Failed to load dinners" }, { status: 500 });
  }

  const dinners = (candidates ?? []).filter((d) => isTomorrowInZone(d.reservation_datetime!, d.timezone, now));

  let sent = 0;
  let failed = 0;

  await Promise.allSettled(
    dinners.map(async (dinner) => {
      if (!dinner.winning_restaurant_place_id) return;

      const { data: restaurant } = await supabase
        .from("restaurant_cache")
        .select("name, address")
        .eq("place_id", dinner.winning_restaurant_place_id)
        .single();

      if (!restaurant) return;

      const dinnerTime = formatInZone(dinner.reservation_datetime!, dinner.timezone, { hour: "numeric", minute: "2-digit" });

      type RecipientRow = { users: { id: string; email: string; email_notifications: Record<string, boolean> | null } };
      let recipients: RecipientRow[] = [];
      let dinnerUrl: string;

      if (dinner.club_id) {
        // Club dinner — notify all club members
        dinnerUrl = `${process.env.NEXT_PUBLIC_APP_URL}/clubs/${dinner.club_id}/dinners/${dinner.id}`;
        const { data: members } = await supabase
          .from("club_members")
          .select("users ( id, email, email_notifications )")
          .eq("club_id", dinner.club_id);
        recipients = (members ?? []) as RecipientRow[];
      } else {
        // One-off dinner — notify RSVPed guests
        dinnerUrl = `${process.env.NEXT_PUBLIC_APP_URL}/dinners/${dinner.id}`;
        const { data: rsvps } = await supabase
          .from("rsvps")
          .select("users ( id, email, email_notifications )")
          .eq("dinner_id", dinner.id)
          .eq("status", "going");
        recipients = (rsvps ?? []) as RecipientRow[];
      }

      const eligible = recipients.filter(
        (r) => r.users?.email && r.users.email_notifications?.dinner_reminder !== false
      );

      const results = await Promise.allSettled(
        eligible.map((r) =>
          sendDinnerReminder({
            to: r.users.email,
            restaurantName: restaurant.name,
            dinnerTime,
            restaurantAddress: restaurant.address ?? "",
            dinnerUrl,
            unsubscribeUrl: generateUnsubscribeUrl(r.users.id, "dinner_reminder"),
          })
        )
      );

      for (const result of results) {
        if (result.status === "fulfilled") sent++;
        else {
          failed++;
          console.error("Dinner reminder: email failed", result.reason);
        }
      }
    })
  );

  return NextResponse.json({ sent, failed });
}
