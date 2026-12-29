import { redirect } from "next/navigation";
import Link from "next/link";
import LinkProblem from "@/components/LinkProblem";
import LocalDate from "@/components/LocalDate";
import { loadOneOffLink } from "@/lib/one-off-link-data";
import { loginPath } from "@/lib/return-path";
import { createClient } from "@/lib/supabase/server";
import AnswerInvite from "./AnswerInvite";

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

  return (
    <main className="min-h-screen bg-surface flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="font-sans text-3xl font-black tracking-tight text-ink">
            dinner<span className="text-gold-ink">club</span>
          </h1>
        </div>

        {/* Teaser card */}
        <div className="bg-white border border-black/8 rounded-2xl px-6 py-7 mb-6">
          <p className="text-xs font-semibold text-ink-muted uppercase tracking-widest mb-4 text-center">
            You&apos;re invited
          </p>

          <div className="text-center mb-5">
            <p className="text-5xl mb-3">{preview.emoji}</p>
            <h2 className="font-sans text-2xl font-bold text-ink">{preview.title}</h2>
            {preview.hostName && (
              <p className="text-xs text-ink-muted mt-2">
                Hosted by <span className="font-semibold text-ink">{preview.hostName}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-2 border-t border-black/5 pt-5">
            {preview.restaurantName && (
              <div className="flex items-center gap-3">
                <span className="text-base">🍴</span>
                <p className="text-sm font-semibold text-ink">{preview.restaurantName}</p>
              </div>
            )}
            {preview.at && (
              <div className="flex items-center gap-3">
                <span className="text-base">📅</span>
                <p className="text-sm text-ink"><LocalDate iso={preview.at} timeZone={preview.timeZone} options={{ weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }} /></p>
              </div>
            )}
          </div>
        </div>

        {/* CTAs */}
        {user ? (
          <AnswerInvite token={token} />
        ) : (
          <div className="flex flex-col gap-3">
            <Link
              href={loginPath(returnPath, { signup: true })}
              className="block w-full bg-slate text-white font-bold py-4 rounded-xl text-center hover:bg-slate-light transition-colors text-sm"
            >
              Create a free account to join →
            </Link>
            <Link
              href={loginPath(returnPath)}
              className="block w-full text-center text-sm font-semibold text-ink-muted hover:text-ink transition-colors py-2"
            >
              I already have an account
            </Link>
          </div>
        )}

        <p className="text-center text-ink-faint text-xs mt-6 leading-relaxed">
          dinnerclub helps friends coordinate where to eat. Free forever.
        </p>
      </div>
    </main>
  );
}
