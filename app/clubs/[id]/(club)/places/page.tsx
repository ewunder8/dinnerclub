import { redirect } from "next/navigation";
import { loadClub, loadPlacesTab } from "@/lib/club-page";
import SavedPlaces from "../../SavedPlaces";

export default async function PlacesTab({ params }: { params: Promise<{ id: string }> }) {
  const { id: clubId } = await params;
  const { club, isNew } = await loadClub(clubId);
  // A brand new club shows its places on its one page
  if (isNew) redirect(`/clubs/${clubId}`);
  return (
    <SavedPlaces
      clubId={clubId}
      city={club.city}
      places={await loadPlacesTab(clubId)}
      empty="Nothing saved yet. Add the places you keep talking about, and vote on them when you plan a dinner."
      wholeTab
    />
  );
}
