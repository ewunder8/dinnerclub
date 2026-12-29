import Link from "next/link";
import ProfileView from "@/components/ProfileView";
import TopBar from "@/components/TopBar";
import { barButton, textLink } from "@/components/styles";
import { loadProfile } from "@/lib/profile-data";
import LogOut from "./LogOut";

export const metadata = { title: "You | dinnerclub" };

export default async function ProfilePage() {
  const person = await loadProfile(null);
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="You" back="/dashboard"><Link href="/profile/edit" className={barButton}>Edit</Link></TopBar>
      <ProfileView person={person}>
        <section aria-label="More" className="flex flex-col items-start">
          <Link href="/profile/emails" className={textLink}>Choose your emails</Link>
          <Link href="/discover" className={textLink}>Past dinners</Link>
          <LogOut />
        </section>
      </ProfileView>
    </main>
  );
}
