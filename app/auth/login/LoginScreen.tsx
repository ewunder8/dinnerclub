"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import ClubCard from "@/components/ClubCard";
import GoogleLogo from "@/components/GoogleLogo";
import LogoBar from "@/components/LogoBar";
import PasswordField from "@/components/PasswordField";
import { field, mainButton, plainButton, textLink } from "@/components/styles";
import { needsConfirmation, resendErrorMessage, wasJustConfirmed } from "@/lib/email-confirmation";
import type { InviteCard } from "@/lib/invite-card";
import { doorWords, newPasswordProblem, signInProblem, TRY_AGAIN } from "@/lib/sign-in";
import { createClient } from "@/lib/supabase/client";

/** Each has its own address (?view=email), so the phone's Back works. "sent" and "reset-sent" wait for an email. */
type View = "door" | "email" | "forgot" | "sent" | "reset-sent";
const VIEWS: View[] = ["door", "email", "forgot", "sent", "reset-sent"];

export default function LoginScreen({ next, invite, problem }: { next: string; invite: InviteCard | null; problem: string | null }) {
  const router = useRouter();
  const params = useSearchParams();
  const view = VIEWS.find((known) => known === params.get("view")) ?? "door";
  const signup = params.get("signup") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(problem);
  const [notice, setNotice] = useState<string | null>(null);
  /** The address that still needs confirming, once a login has failed because of it */
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  const show = (to: { view?: View; signup?: boolean }, { replace = false } = {}) => {
    const address = new URLSearchParams(window.location.search);
    address.delete("error");
    if (to.view) address.set("view", to.view);
    if (to.signup !== undefined) address.delete("signup");
    if (to.signup) address.set("signup", "1");
    window.history[replace ? "replaceState" : "pushState"](null, "", `?${address}`);
    setError(null);
    setNotice(null);
    setUnconfirmed(null);
  };

  useEffect(() => {
    if (!wasJustConfirmed(window.location.hash)) return;
    // Also takes the sign-in details out of the address bar
    show({ view: "email", signup: false }, { replace: true });
    setNotice("Your email is confirmed. Log in to continue.");
  }, []);

  // The same base as every sign-in link: Supabase only accepts addresses on its list, and
  // quietly sends everyone else to the home page without their invite
  const returnTo = (path: string) => `${process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin}${path}`;
  const confirmReturn = () => returnTo(`/auth/callback?next=${encodeURIComponent(next)}`);

  /** Only one at a time, and a lost connection never leaves the button stuck */
  const run = (work: () => Promise<void>) => async (event?: FormEvent) => {
    event?.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    await work().catch(() => setError(TRY_AGAIN));
    setBusy(false);
  };

  const withGoogle = run(async () => {
    // In a cookie, because an address with it isn't on Supabase's list
    if (next !== "/dashboard") {
      document.cookie = `dc_return_to=${encodeURIComponent(next)}; path=/; max-age=600; secure; samesite=lax`;
    }
    const { error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: returnTo("/auth/callback") } });
    if (error) setError(signInProblem(error));
  });

  const makeAccount = run(async () => {
    const short = newPasswordProblem(password);
    if (short) return setError(short);
    const { error } = await createClient().auth.signUp({ email, password, options: { emailRedirectTo: confirmReturn() } });
    if (error) setError(signInProblem(error));
    else show({ view: "sent" });
  });

  const logIn = run(async () => {
    setUnconfirmed(null);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    if (needsConfirmation(error)) setUnconfirmed(email);
    else if (error) setError(signInProblem(error));
    else router.push(next);
  });

  const sendReset = async () => {
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: returnTo("/auth/callback?next=/auth/reset-password") });
    return error && signInProblem(error);
  };
  const forgot = run(async () => {
    const wrong = await sendReset();
    if (wrong) setError(wrong);
    else show({ view: "reset-sent" });
  });
  const sendResetAgain = run(async () => {
    const wrong = await sendReset();
    if (wrong) setError(wrong);
    else setNotice("Sent. Open the newest email, because older links won't work.");
  });

  const confirmAgain = (address: string) => run(async () => {
    const { error } = await createClient().auth.resend({ type: "signup", email: address, options: { emailRedirectTo: confirmReturn() } });
    if (error) setError(resendErrorMessage(error));
    else setNotice(`Sent to ${address}. Open the newest email, because older links won't work.`);
  });

  const door = doorWords({ signup, invited: !!invite, next });
  const heading = {
    door: door.heading,
    email: signup ? "Make your account" : "Log in",
    forgot: "Reset your password",
    sent: "Check your email",
    "reset-sent": "Check your email",
  }[view];
  const back = {
    door: "/",
    email: () => show({ view: "door" }, { replace: true }),
    forgot: () => show({ view: "email" }, { replace: true }),
    sent: () => show({ view: "email" }, { replace: true }),
    "reset-sent": () => show({ view: "forgot" }, { replace: true }),
  }[view];

  const messages = (
    <>
      <p role="alert" className="text-red-700 empty:hidden">{error}</p>
      <p role="status" className="empty:hidden [overflow-wrap:anywhere]">{notice}</p>
    </>
  );
  const emailField = (
    <label className="flex flex-col gap-2 font-bold">
      Email
      <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" className={`${field} font-normal`} />
    </label>
  );

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <LogoBar back={back} />
      <div className="w-full max-w-md mx-auto px-5 pt-6 pb-12 flex flex-col gap-6">
        {invite && view === "door" && <ClubCard name={invite.name} emoji={invite.emoji} city={invite.city} color={invite.color} heading="p" intro={invite.intro} />}
        <div className="flex flex-col gap-1.5">
          <h1 className="font-sans text-[28px] font-extrabold leading-[1.12]">{heading}</h1>
          {view === "door" && door.text && <p className="text-ink-muted">{door.text}</p>}
          {view === "forgot" && <p className="text-ink-muted">We&apos;ll email you a link.</p>}
        </div>

        {view === "door" && (
          <div className="flex flex-col gap-3">
            {messages}
            <button type="button" onClick={withGoogle} disabled={busy} className={mainButton}>
              <span className="inline-flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-white flex items-center justify-center"><GoogleLogo /></span>
                Continue with Google
              </span>
            </button>
            <button type="button" onClick={() => show({ view: "email" })} className={plainButton}>Use my email</button>
          </div>
        )}

        {view === "email" && (
          <form onSubmit={signup ? makeAccount : logIn} className="flex flex-col gap-5">
            {emailField}
            <PasswordField label={signup ? "Make up a password" : "Password"} value={password} onChange={setPassword} isNew={signup} hint={signup ? "At least 6 characters." : undefined} />
            {unconfirmed && (
              <div className="rounded-2xl bg-snow p-4 flex flex-col items-start">
                <div role="alert">
                  <p className="font-bold">Confirm your email first</p>
                  <p>Open the newest email from us and tap the link.</p>
                </div>
                <button type="button" onClick={confirmAgain(unconfirmed)} disabled={busy} className={textLink}>Send it again</button>
              </div>
            )}
            {messages}
            <button type="submit" disabled={busy} className={mainButton}>{busy ? "One moment…" : signup ? "Make my account" : "Log in"}</button>
            {!signup && <button type="button" onClick={() => show({ view: "forgot" })} className={`${textLink} self-start -mt-2`}>I forgot my password</button>}
          </form>
        )}

        {view === "forgot" && (
          <form onSubmit={forgot} className="flex flex-col gap-5">
            {emailField}
            {messages}
            <button type="submit" disabled={busy} className={mainButton}>{busy ? "Sending…" : "Email me a link"}</button>
          </form>
        )}

        {view === "sent" && (
          <Inbox
            email={email} text="Tap the link we sent to" messages={messages} busy={busy} again={confirmAgain(email)}
            note="No email comes if you already have an account." change={() => show({ view: "email" }, { replace: true })}
          >
            <button type="button" onClick={() => show({ view: "email", signup: false }, { replace: true })} className={textLink}>I already have an account</button>
          </Inbox>
        )}
        {view === "reset-sent" && (
          <Inbox email={email} text="If you have an account, there's a link to reset your password on its way to" messages={messages} busy={busy} again={sendResetAgain} change={() => show({ view: "forgot" }, { replace: true })} />
        )}

        {(view === "door" || view === "email") && (
          <p className="text-ink-muted">
            {signup ? "Have an account?" : "New here?"}{" "}
            <button type="button" onClick={() => show({ signup: !signup }, { replace: true })} className={textLink}>{signup ? "Log in" : "Make an account"}</button>
          </p>
        )}
        {(view === "door" || (view === "email" && signup)) && (
          <p className="text-[15px] text-ink-muted">
            By continuing you agree to our <a href="/terms" target="_blank" className="underline">Terms</a> and <a href="/privacy" target="_blank" className="underline">Privacy Policy</a>.
          </p>
        )}
      </div>
    </main>
  );
}

type InboxProps = { email: string; text: string; messages: ReactNode; busy: boolean; again: () => void; change: () => void; note?: string; children?: ReactNode };

function Inbox({ email, text, messages, busy, again, change, note, children }: InboxProps) {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="[overflow-wrap:anywhere]">{text} <strong>{email || "your email"}</strong>.</p>
      <p className="text-ink-muted">It can take a minute. Check spam if you don&apos;t see it.{note && ` ${note}`}</p>
      {messages}
      <div className="flex flex-col items-start">
        {/* After a refresh the address is gone, so there's nowhere to send it */}
        {email && <button type="button" onClick={again} disabled={busy} className={textLink}>Send it again</button>}
        <button type="button" onClick={change} className={textLink}>Use a different email</button>
        {children}
      </div>
    </div>
  );
}
