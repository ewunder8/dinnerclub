import BackBar from "@/components/BackBar";
import ProfileView from "@/components/ProfileView";
import { loadProfile } from "@/lib/profile-data";

export const metadata = { title: "Profile | dinnerclub" };

export default async function FriendPage({ params }: { params: Promise<{ id: string }> }) {
  const person = await loadProfile((await params).id);
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <BackBar title={person.firstName} />
      <ProfileView person={person} />
    </main>
  );
}
