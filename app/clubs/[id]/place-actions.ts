"use server";

import { NOT_SAVED, visitClub } from "@/lib/club-visit";

type Result = { error?: string };

const NOTE_LENGTH = 200;

/** Call saveRestaurant() first, so the place itself is there */
export async function savePlace({ clubId, placeId, note }: { clubId: string; placeId: string; note: string }): Promise<Result & { savedId?: string }> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  const { supabase, userId } = visit;
  const { data: already } = await supabase.from("club_wishlist").select("id").eq("club_id", clubId).eq("place_id", placeId).maybeSingle();
  if (already) return { error: "Someone already saved this one." };
  const { data: saved, error } = await supabase
    .from("club_wishlist")
    .insert({ club_id: clubId, place_id: placeId, added_by: userId, note: String(note ?? "").trim().slice(0, NOTE_LENGTH) || null })
    .select("id")
    .single();
  return error ? { error: NOT_SAVED } : { savedId: saved.id };
}

/** The access rules let only whoever added it, and owners */
export async function removePlace({ clubId, savedId }: { clubId: string; savedId: string }): Promise<Result> {
  const visit = await visitClub(clubId);
  if ("error" in visit) return visit;
  const { supabase, userId, isOwner } = visit;
  const mine = supabase.from("club_wishlist").delete().eq("id", savedId).eq("club_id", clubId);
  const { data: gone, error } = await (isOwner ? mine : mine.eq("added_by", userId)).select("id");
  if (error) return { error: NOT_SAVED };
  return gone.length > 0 ? {} : { error: "Only whoever added it, or an owner, can remove it." };
}
