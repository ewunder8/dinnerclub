import { notFound, redirect } from "next/navigation";
import LinkProblem from "@/components/LinkProblem";
import { dinnerLinkPath, joinCompletePath, type DinnerNight } from "@/lib/dinner-link";
import { loadDinnerLink, type DinnerPreview } from "@/lib/dinner-link-data";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import { dateOnlyToTimestamp, formatInZone } from "@/lib/timezone";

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

  const joinPath = joinCompletePath(token, dinnerId);
  const planning = preview.hostName ? `${preview.hostName} is planning a dinner` : "You're invited to a dinner";
  const intro = state === "past" ? "You've been invited to join" : planning;

  return (
    <main className="min-h-screen bg-slate flex flex-col items-center justify-center p-6">
      <p className="font-sans text-xl font-extrabold text-white/40 mb-12">
        dinner<span className="text-citrus">club</span>
      </p>

      <div className="w-full max-w-md bg-surface rounded-3xl overflow-hidden shadow-2xl">
        <div className="bg-slate-light p-8">
          <p className="text-white/80 text-sm mb-4">
            {intro}
          </p>
          <h1 className="font-sans text-3xl font-bold text-white break-words">
            {preview.clubEmoji} {preview.clubName}
          </h1>
          {preview.clubCity && <p className="text-white/80 text-sm mt-2">{preview.clubCity}</p>}
        </div>

        <div className="p-8 flex flex-col gap-6">
          {state === "past" ? (
            <p className="text-ink">This dinner already happened. You can still join for the next one.</p>
          ) : (
            <>
              <Night preview={preview} />
              <Places preview={preview} />
            </>
          )}

          <div>
            {/* A plain link: opening the join page is what joins the club, so it must never load early */}
            <a
              href={user ? joinPath : loginPath(joinPath, { signup: true })}
              className="block w-full bg-slate text-white text-center font-bold py-4 px-4 rounded-xl hover:bg-slate-light transition-colors break-words"
            >
              Join {preview.clubName}
            </a>
            {!user && (
              <p className="text-ink-muted text-xs text-center mt-3">
                You&apos;ll create a free account or log in. Takes 30 seconds.
              </p>
            )}
            {logIn && (
              <a href={logIn.href} className="block text-ink-muted text-sm text-center underline mt-2 py-2 hover:text-ink transition-colors">
                {logIn.label}
              </a>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

function formatNight({ at, timeZone }: DinnerNight): string {
  return formatInZone(at, timeZone, { weekday: "long", month: "short", day: "numeric" });
}

function Night({ preview }: { preview: DinnerPreview }) {
  if (preview.lockedNight) {
    return <p className="text-ink font-semibold">It&apos;s on {formatNight(preview.lockedNight)}.</p>;
  }
  if (preview.nights.length === 0) {
    return <p className="text-ink">The night is still to be decided.</p>;
  }
  return (
    <section>
      <h2 className="text-sm text-ink-muted mb-2">Nights to choose from</h2>
      <ul className="flex flex-col gap-1">
        {preview.nights.map((night) => (
          <li key={night} className="text-ink font-semibold">{formatNight({ at: dateOnlyToTimestamp(night), timeZone: "UTC" })}</li>
        ))}
      </ul>
      <p className="text-ink-muted text-sm mt-3">Join to say which ones work for you.</p>
    </section>
  );
}

function Places({ preview }: { preview: DinnerPreview }) {
  if (preview.places.length === 0) return null;
  return (
    <section>
      <h2 className="text-sm text-ink-muted mb-2">{preview.placeDecided ? "Where" : "Places so far"}</h2>
      <ul className="flex flex-col gap-2">
        {preview.places.map((place) => (
          <li key={place.id}>
            <p className="text-ink font-semibold break-words">{place.name}</p>
            <div className="flex gap-4">
              <PlaceLink href={place.mapsUrl} label="Google Maps" place={place.name} />
              {place.beliUrl && <PlaceLink href={place.beliUrl} label="Beli" place={place.name} />}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlaceLink({ href, label, place }: { href: string; label: string; place: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`${place} on ${label}`}
      className="text-ink-muted text-sm underline py-1.5 hover:text-ink transition-colors"
    >
      {label}
    </a>
  );
}
