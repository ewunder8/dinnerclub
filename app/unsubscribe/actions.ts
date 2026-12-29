"use server";

import { redirect } from "next/navigation";
import { EMAIL_PREFERENCES } from "@/lib/email-preferences";
import { createAdminClient } from "@/lib/supabase/admin";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";

/** Turns one kind of email off. Works signed out: the signature in the link says whose it is. */
export async function stopEmails(formData: FormData) {
  const uid = String(formData.get("uid") ?? "");
  const key = String(formData.get("key") ?? "");
  const sig = String(formData.get("sig") ?? "");
  const back = `/unsubscribe?${new URLSearchParams({ uid, key, sig })}`;

  // The page explains a link that isn't valid
  if (!EMAIL_PREFERENCES.some((p) => p.key === key) || !verifyUnsubscribeToken(uid, key, sig)) redirect(back);

  const admin = createAdminClient();
  const { data: user, error } = await admin.from("users").select("email_notifications").eq("id", uid).single();
  const saved = error
    ? { error }
    : await admin
        .from("users")
        .update({ email_notifications: { ...(user.email_notifications as Record<string, boolean> | null), [key]: false } })
        .eq("id", uid);

  if (saved.error) {
    console.error("Couldn't turn an email off:", saved.error.message);
    redirect(`${back}&failed=1`);
  }
  redirect(back);
}
