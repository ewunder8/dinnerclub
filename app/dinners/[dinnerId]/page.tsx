import type { Metadata } from "next";
import DinnerView from "@/components/dinner/DinnerView";
import { arrivingFrom, loadDinnerPage } from "@/lib/dinner-page";
import { hostedBy } from "@/lib/member-name";
import { loadOneOff } from "@/lib/one-off-dinner";

type Props = {
  params: Promise<{ dinnerId: string }>;
  /** From links in emails: see arrivingFrom() */
  searchParams: Promise<{ calendar?: string; answer?: string; stars?: string }>;
};

export const metadata: Metadata = { title: "Dinner | dinnerclub" };

export default async function OneOffDinnerPage(props: Props) {
  const [{ dinnerId }, search] = await Promise.all([props.params, props.searchParams]);
  const path = `/dinners/${dinnerId}`;
  const query = new URLSearchParams(Object.entries(search).filter(([, value]) => typeof value === "string")).toString();
  const { admin, dinner, user, isHost, people, token } = await loadOneOff(dinnerId, query ? `${path}?${query}` : path);

  const isOver = dinner.status === "cancelled" || dinner.status === "completed";
  const host = people.find((person) => person.id === dinner.created_by);
  const page = await loadDinnerPage({
    supabase: admin, dinner, userId: user.id, isHost, people,
    title: "Dinner",
    card: { name: dinner.title ?? "Dinner", emoji: dinner.emoji, about: host ? hostedBy([host], user.id) : null, color: "gold" },
    paths: { dinner: path, back: "/dashboard", edit: isHost && !isOver ? `${path}/edit` : null, plan: "/dinners/new" },
    // Once the list is closed, the link only says so
    shareUrl: token && dinner.status === "polling" ? `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/dinners/join/${token}` : null,
  });
  return <DinnerView key={page.stage.moment} dinner={page} arriving={arrivingFrom(search)} />;
}
