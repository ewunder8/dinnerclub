"use server";

import { revalidatePath } from "next/cache";
import { SIGNED_OUT } from "@/lib/dinner-host";
import { EMAIL_PREFERENCES, type EmailPreferenceKey } from "@/lib/email-preferences";
import { photoFolder } from "@/lib/photo";
import { cleanProfile, type ProfileFields } from "@/lib/profile";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const FAILED = "Your changes weren't saved. Try again.";

export async function saveProfile(fields: ProfileFields): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const { data: now } = await supabase.from("users").select("avatar_url").eq("id", user.id).maybeSingle();
  if (!now) return { error: FAILED };
  const { profile, error: problem } = cleanProfile(fields ?? {}, { avatarUrl: now.avatar_url, photoFolder: photoFolder(user.id) });
  if (problem !== undefined) return { error: problem };

  const { error } = await supabase.from("users").update(profile).eq("id", user.id);
  if (error) {
    console.error("Couldn't save a profile:", error.message);
    return { error: FAILED };
  }
  // Their name and face are on almost every page
  revalidatePath("/", "layout");
  return {};
}

/** Turns one kind of email on or off, and leaves the others as they are. */
export async function setEmail(key: EmailPreferenceKey, on: boolean): Promise<{ error?: string }> {
  if (!EMAIL_PREFERENCES.some((preference) => preference.key === key)) return { error: FAILED };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  // Admin client: people's own sessions can't read this column
  const { data: now, error: readError } = await createAdminClient().from("users").select("email_notifications").eq("id", user.id).maybeSingle();
  const { error } = readError || !now
    ? { error: readError ?? { message: "no profile" } }
    : await supabase.from("users").update({ email_notifications: { ...now.email_notifications, [key]: on === true } }).eq("id", user.id);
  if (error) {
    console.error("Couldn't change an email setting:", error.message);
    return { error: "That wasn't saved. Try again." };
  }
  revalidatePath("/profile/emails");
  return {};
}
