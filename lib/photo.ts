import type { SupabaseClient } from "@supabase/supabase-js";
import { MAX_PHOTO_BYTES } from "@/lib/profile";
import type { Database } from "@/lib/supabase/database.types";

/** Where someone's own photos live. Everything saved as a photo has to start with this. */
export const photoFolder = (userId: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/avatars/${userId}/`;

/** What's wrong with a photo they picked, or null */
export function photoProblem(file: File): string | null {
  if (!file.type.startsWith("image/")) return "That isn't a photo. Pick another one.";
  if (file.size > MAX_PHOTO_BYTES) return "That photo is over 5 MB. Pick a smaller one.";
  return null;
}

export async function uploadPhoto(supabase: SupabaseClient<Database>, userId: string, file: File): Promise<{ url: string } | { error: string }> {
  const ending = file.name.split(".").pop()?.replace(/[^a-z0-9]/gi, "").toLowerCase() || "jpg";
  const path = `${userId}/avatar.${ending}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
  if (error) {
    console.error("Couldn't upload a photo:", error.message);
    return { error: "Your photo didn't upload. Try again, or pick another one." };
  }
  // The address stays the same for a new photo, so without this phones keep showing the old one
  return { url: `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}` };
}
