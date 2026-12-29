import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import ClubCard, { CardNight } from "@/components/ClubCard";
import LinkProblem from "@/components/LinkProblem";
import PlaceLinks from "@/components/PlaceLinks";
import { sectionHeading, textLink } from "@/components/styles";
import { dinnerLinkPath } from "@/lib/dinner-link";
import { loadDinnerLink } from "@/lib/dinner-link-data";
import { linkCard } from "@/lib/link-card";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import AnswerThenJoin from "./AnswerThenJoin";

export async function generateMetadata(props: { params: Promise<{ token: string; dinnerId: string }> }): Promise<Metadata> {
  const { token, dinnerId } = await props.params;
  const { state, preview } = await loadDinnerLink(token, dinnerId, null);
  if (!preview) return {};
  const { title, description } = linkCard(state === "past", preview);
  return { title: `${title} | dinnerclub`, description, openGraph: { title, description } };
}

// The link people share for a club dinner. Members go straight to the dinner.
// Everyone else sees what's planned, and can join the club from here.
export default async function DinnerLinkPage(props: {
  params: Promise<{ token: string; dinnerId: string }>;
}) {
  const { token, dinnerId } = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { state, clubId, clubName, preview } = await loadDinnerLink(token, dinnerId, user?.id ?? null);

  if (state === "member") redirect(`/clubs/${clubId}/dinners/${dinnerId}`);

  // Someone already in the club may just need to log in
  const logIn = user
    ? undefined
    : { href: loginPath(dinnerLinkPath(token, dinnerId)), label: "Already in the club? Log in" };

  if (state === "invite_ended") {
    return (
      <LinkProblem
        emoji="⏰"
        title="This link has stopped working"
        message={`Ask a member of ${clubName} for a new one.`}
        secondary={logIn}
      />
    );
  }

  if (state === "cancelled") {
    return (
      <LinkProblem
        emoji="🍽️"
        title="This dinner was cancelled"
        message={`Ask a member of ${clubName} what's next.`}
        secondary={logIn}
      />
    );
  }

  if (!preview) notFound();

  const past = state === "past";
  const card = linkCard(past, preview);
  const nights = past || preview.lockedNight ? [] : preview.nights;
  const winner = preview.placeDecided ? preview.places[0] : null;

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <header className="bg-slate min-h-[64px] flex items-center justify-center">
        <p className="font-sans text-xl font-extrabold text-white">dinner<span className="text-citrus">club</span></p>
      </header>
      <AnswerThenJoin
        token={token}
        dinnerId={dinnerId}
        clubName={preview.clubName}
        nights={nights}
        signedIn={!!user}
        top={
          <ClubCard
            name={preview.clubName}
            emoji={preview.clubEmoji}
            city={preview.clubCity}
            color={preview.clubColor}
            heading="h1"
            intro={card.intro}
            seal={!past && preview.lockedNight ? "The night is set" : undefined}
          >
            {card.when && <CardNight color={preview.clubColor} when={card.when} where={card.where} />}
          </ClubCard>
        }
      >
        {past && <p>This dinner already happened. You can still join for the next one.</p>}
        {!past && !preview.lockedNight && nights.length === 0 && <p>The night is still to be decided.</p>}
        {!past && preview.places.length > 0 && (
          <section>
            <h2 className={sectionHeading}>{winner ? "Where" : "Places so far"}</h2>
            <ul className="flex flex-col divide-y divide-black/8">
              {preview.places.map((place) => (
                <li key={place.id} className="py-2">
                  <p className="font-semibold [overflow-wrap:anywhere]">{place.name}</p>
                  <div className="flex gap-5"><PlaceLinks place={{ place_id: place.id, name: place.name, beli_url: place.beliUrl }} /></div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {logIn && <a href={logIn.href} className={`${textLink} self-start`}>{logIn.label}</a>}
      </AnswerThenJoin>
    </main>
  );
}
