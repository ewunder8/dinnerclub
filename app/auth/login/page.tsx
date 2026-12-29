"use client";

import { createClient } from "@/lib/supabase/client";
import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { needsConfirmation, resendErrorMessage, wasJustConfirmed } from "@/lib/email-confirmation";
import { safeReturnPath } from "@/lib/return-path";

function LoginForm() {
  const supabase = createClient();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(searchParams.get("signup") === "1");
  const [forgotPassword, setForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showEmail, setShowEmail] = useState(false);
  const next = safeReturnPath(searchParams.get("next"));

  const urlError = searchParams.get("error");
  const ERROR_MESSAGES: Record<string, string> = {
    auth_failed: "That didn't sign you in. If you just confirmed your email, log in to continue.",
    invite_expired: "That invite link has expired. Ask for a new one.",
  };

  const [error, setError] = useState<string | null>(
    urlError ? (ERROR_MESSAGES[urlError] ?? "Something went wrong. Please try again.") : null
  );

  const [notice, setNotice] = useState<string | null>(null);
  // The address that still needs confirming, once a login has failed because of it
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);

  useEffect(() => {
    if (!wasJustConfirmed(window.location.hash)) return;
    // Take the sign-in details out of the address bar
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    setError(null);
    setNotice("Your email is confirmed. Log in to continue.");
    setIsSignUp(false);
    setShowEmail(true);
  }, []);

  // Same base URL as the other sign-in links: Supabase only accepts addresses on its
  // allowlist, and quietly sends everyone else to the home page without their invite
  const confirmationReturnUrl = () => {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin;
    return `${appUrl}/auth/callback?next=${encodeURIComponent(next)}`;
  };

  const handleResend = async () => {
    if (!unconfirmedEmail) return;
    setLoading(true);
    setError(null);
    setNotice(null);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: unconfirmedEmail,
      options: { emailRedirectTo: confirmationReturnUrl() },
    });
    if (error) setError(resendErrorMessage(error));
    else setNotice(`Sent to ${unconfirmedEmail}. Open the newest email, because older links won't work.`);
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    // Store next in cookie — don't put it in redirectTo URL (breaks Supabase allowlist)
    if (next !== "/dashboard") {
      document.cookie = `dc_return_to=${encodeURIComponent(next)}; path=/; max-age=600; secure; samesite=lax`;
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${appUrl}/auth/callback` },
    });
    if (error) setError(error.message);
    setLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? window.location.origin;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${appUrl}/auth/callback?next=/auth/reset-password`,
    });
    if (error) setError(error.message);
    else setResetSent(true);
    setLoading(false);
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    setUnconfirmedEmail(null);

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: confirmationReturnUrl() },
      });
      if (error) setError(error.message);
      else router.push(`/auth/check-email?email=${encodeURIComponent(email)}&next=${encodeURIComponent(next)}`);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (needsConfirmation(error)) {
        setError("Your email isn't confirmed yet. Open the link in the newest email from us.");
        setUnconfirmedEmail(email);
      } else if (error) setError(error.message);
      else router.push(next);
    }

    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-snow flex items-center justify-center p-6">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-10">
          <h1 className="font-sans text-4xl font-black tracking-tight text-ink">
            dinner<span className="text-citrus-dark">club</span>
          </h1>
          <p className="text-ink-muted text-sm mt-2">
            {isSignUp ? "Create your account" : "Welcome back"}
          </p>
        </div>

        {/* Social auth */}
        <div className="flex flex-col gap-3 mb-6">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="flex items-center justify-center gap-3 w-full py-3 px-4 bg-white border border-black/10 rounded-xl font-semibold text-ink hover:border-black/25 hover:shadow-sm transition-all disabled:opacity-50"
          >
            <svg width="18" height="18" viewBox="0 0 48 48">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.08 17.74 9.5 24 9.5z"/>
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.31-8.16 2.31-6.26 0-11.57-3.59-13.46-8.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
            </svg>
            Continue with Google
          </button>
        </div>

        {/* Divider */}
        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 h-px bg-black/10" />
          <span className="text-ink-faint text-xs uppercase tracking-widest">or</span>
          <div className="flex-1 h-px bg-black/10" />
        </div>

        {/* Email toggle */}
        {!showEmail ? (
          <button
            onClick={() => setShowEmail(true)}
            className="w-full py-3 px-4 border border-slate/20 rounded-xl font-semibold text-ink hover:border-slate transition-colors"
          >
            Continue with Email
          </button>
        ) : forgotPassword ? (
          resetSent ? (
            <div className="text-center">
              <p className="text-ink font-semibold mb-1">Check your inbox</p>
              <p className="text-ink-muted text-sm">We sent a password reset link to <span className="font-semibold text-ink">{email}</span>.</p>
              <button onClick={() => { setForgotPassword(false); setResetSent(false); }} className="text-citrus-dark font-semibold text-sm mt-4">
                Back to log in
              </button>
            </div>
          ) : (
            <form onSubmit={handleForgotPassword} className="flex flex-col gap-3">
              <p className="text-sm text-ink-muted">Enter your email and we&apos;ll send you a reset link.</p>
              <input
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full py-3 px-4 border border-slate/20 rounded-xl text-ink placeholder-ink-faint focus:outline-none focus:border-slate bg-surface"
              />
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-slate text-white font-bold rounded-xl hover:bg-slate-light transition-colors disabled:opacity-50"
              >
                {loading ? "..." : "Send reset link →"}
              </button>
              <button type="button" onClick={() => setForgotPassword(false)} className="text-ink-muted text-sm text-center hover:text-ink transition-colors">
                Back to log in
              </button>
            </form>
          )
        ) : (
          <form onSubmit={handleEmailAuth} className="flex flex-col gap-3">
            <input
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full py-3 px-4 border border-slate/20 rounded-xl text-ink placeholder-ink-faint focus:outline-none focus:border-slate bg-surface"
            />
            <input
              type="password"
              placeholder={isSignUp ? "Create a password" : "Password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full py-3 px-4 border border-slate/20 rounded-xl text-ink placeholder-ink-faint focus:outline-none focus:border-slate bg-surface"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-slate text-white font-bold rounded-xl hover:bg-slate-light transition-colors disabled:opacity-50"
            >
              {loading ? "..." : isSignUp ? "Create Account →" : "Log In →"}
            </button>
            {!isSignUp && (
              <button
                type="button"
                onClick={() => { setForgotPassword(true); setError(null); }}
                className="text-ink-muted text-sm text-center hover:text-ink transition-colors"
              >
                Forgot password?
              </button>
            )}
          </form>
        )}

        {/* Feedback */}
        {error && (
          <p role="alert" className="text-red-500 text-sm text-center mt-4">{error}</p>
        )}
        {notice && (
          <p role="status" className="text-ink text-sm text-center mt-4">{notice}</p>
        )}
        {unconfirmedEmail && !isSignUp && !forgotPassword && (
          <p className="text-center text-ink-muted text-sm mt-2">
            Can&apos;t find it?{" "}
            <button
              type="button"
              onClick={handleResend}
              disabled={loading}
              className="text-citrus-dark font-semibold disabled:opacity-50"
            >
              Send it again
            </button>
          </p>
        )}

        {/* Switch mode */}
        {!forgotPassword && (
          <p className="text-center text-ink-muted text-sm mt-6">
            {isSignUp ? "Already have an account?" : "Don't have an account?"}{" "}
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-citrus-dark font-semibold"
            >
              {isSignUp ? "Log in" : "Sign up free"}
            </button>
          </p>
        )}

        {/* Terms */}
        <p className="text-center text-ink-faint text-xs mt-4 leading-relaxed">
          By continuing you agree to our{" "}
          <a href="/terms" target="_blank" className="underline hover:text-ink">Terms of Service</a> and{" "}
          <a href="/privacy" target="_blank" className="underline hover:text-ink">Privacy Policy</a>.
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
