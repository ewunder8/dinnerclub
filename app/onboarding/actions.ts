"use server";

import { SIGNED_OUT } from "@/lib/dinner-host";
import { googleProfile } from "@/lib/google-profile";
import { photoFolder } from "@/lib/photo";
import { cleanSetup } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export async function saveNewCard(input: { name: string; city: string; face: string | null }): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: SIGNED_OUT };

  const { profile, error: problem } = cleanSetup(input ?? {}, { googlePhoto: googleProfile(user).photo, photoFolder: photoFolder(user.id) });
  if (problem !== undefined) return { error: problem };

  // email_notifications is left to the database: people's own sessions may not add it
  const { error } = await supabase.from("users").upsert({ id: user.id, email: user.email ?? "", ...profile, beli_connected: false });
  if (error) {
    console.error("Couldn't save a new profile:", error.message);
    return { error: "Your card wasn't saved. Try again." };
  }
  return {};
}
