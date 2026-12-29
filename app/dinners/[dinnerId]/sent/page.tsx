import Link from "next/link";
import { redirect } from "next/navigation";
import BottomBar from "@/components/BottomBar";
import ClubCard, { CardNight } from "@/components/ClubCard";
import TopBar from "@/components/TopBar";
import { mainButton } from "@/components/styles";
import { loadOneOff } from "@/lib/one-off-dinner";
import { oneOffLinkCard } from "@/lib/one-off-link";
import SendInvite from "./SendInvite";

export const metadata = { title: "Ready to send | dinnerclub" };

/** Where a host lands after making a one-off: send the link. */
export default async function OneOffSentPage({ params }: { params: Promise<{ dinnerId: string }> }) {
  const { dinnerId } = await params;
  const path = `/dinners/${dinnerId}`;
  const { admin, dinner, isHost, token } = await loadOneOff(dinnerId, `${path}/sent`);
  // Once the list is closed, or the dinner is off, there's nothing to send
  if (!isHost || !token || dinner.status !== "polling") redirect(path);

  const { data: place } = dinner.winning_restaurant_place_id
    ? await admin.from("restaurant_cache").select("name").eq("place_id", dinner.winning_restaurant_place_id).maybeSingle()
    : { data: null };
  const title = dinner.title ?? "Dinner";
  const card = oneOffLinkCard("ask", { title, hostName: null, at: dinner.target_date, timeZone: dinner.timezone, place });

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="One dinner" back="/dashboard" />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-8 flex flex-col gap-6">
        <h2 className="font-sans text-[26px] font-extrabold leading-tight">Ready to send</h2>
        <ClubCard name={title} emoji={dinner.emoji} city="Hosted by you" color="gold">
          {card.when && <CardNight color="gold" when={card.when} where={card.where} />}
        </ClubCard>
        <SendInvite title={title} url={`${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dinners/join/${token}`} />
      </div>
      <BottomBar>
        <Link href={path} className={mainButton}>See the dinner</Link>
      </BottomBar>
    </main>
  );
}
