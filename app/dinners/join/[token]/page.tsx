import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ClubCard, { CardNight } from "@/components/ClubCard";
import LinkProblem from "@/components/LinkProblem";
import LogoBar from "@/components/LogoBar";
import PlaceLinks from "@/components/PlaceLinks";
import { textLink } from "@/components/styles";
import { oneOffLinkCard } from "@/lib/one-off-link";
import { loadOneOffLink } from "@/lib/one-off-link-data";
import { shortAddress } from "@/lib/place-text";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import AnswerInvite from "./AnswerInvite";

export async function generateMetadata(props: { params: Promise<{ token: string }> }): Promise<Metadata> {
  const { state, preview } = await loadOneOffLink((await props.params).token, null);
  if (!preview) return {};
  const { title, description } = oneOffLinkCard(state, preview);
  return { title: `${title} | dinnerclub`, description, openGraph: { title, description } };
}

// The link people share for a one-off dinner. Opening it never answers for anyone.
export default async function JoinOneOffDinnerPage(props: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await props.params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { state, dinnerId, preview } = await loadOneOffLink(token, user?.id ?? null);

  if (state === "dinner") redirect(`/dinners/${dinnerId}`);

  const returnPath = `/dinners/join/${encodeURIComponent(token)}`;
  const host = preview?.hostName ?? "the host";
  // Hosts and guests who already answered can still get in
  const logIn = user ? undefined : { href: loginPath(returnPath), label: "Already on the list? Log in" };

  if (state === "not_found" || !preview) {
    return (
      <LinkProblem
        emoji="🔗"
        title="This link doesn't lead to a dinner"
        message="Check that you copied all of it, or ask for a new one."
      />
    );
  }
  if (state === "cancelled") {
    return (
      <LinkProblem emoji="🍽️" title="This dinner was cancelled" message={`Ask ${host} what's next.`} secondary={logIn} />
    );
  }
  if (state === "past") {
    return (
      <LinkProblem emoji="🍽️" title="This dinner already happened" message={`Ask ${host} about the next one.`} secondary={logIn} />
    );
  }
  if (state === "closed") {
    return (
      <LinkProblem
        emoji="🔒"
        title="The guest list is closed"
        message={`If you think you should be on it, ask ${host} to let you in.`}
        secondary={logIn}
      />
    );
  }
  if (state === "expired") {
    return (
      <LinkProblem emoji="⏰" title="This link has stopped working" message={`Ask ${host} for a new one.`} secondary={logIn} />
    );
  }

  const card = oneOffLinkCard(state, preview);
  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <LogoBar />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-6 pb-10 flex flex-col gap-7">
        <ClubCard name={preview.title} emoji={preview.emoji} city={card.hosted} color="gold" heading="h1" intro="You're invited">
          {card.when && (
            <CardNight
              color="gold"
              when={card.when}
              where={<>{card.where}{preview.place?.address && <span className="block font-normal">{shortAddress(preview.place.address)}</span>}</>}
            />
          )}
        </ClubCard>
        <AnswerInvite token={token} host={host} signedIn={!!user} />
        {preview.place && <div className="flex gap-5"><PlaceLinks place={preview.place} /></div>}
        {logIn && <a href={logIn.href} className={`${textLink} self-start`}>{logIn.label}</a>}
      </div>
    </main>
  );
}
