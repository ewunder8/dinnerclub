import { createAdminClient } from "@/lib/supabase/admin";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";
import { EMAIL_PREFERENCES } from "@/lib/email-preferences";
import Link from "next/link";
import { stopEmails } from "./actions";

export default async function UnsubscribePage(props: {
  searchParams: Promise<{ uid?: string; key?: string; sig?: string; failed?: string }>;
}) {
  const searchParams = await props.searchParams;
  const { uid, key, sig, failed } = searchParams;

  const preference = EMAIL_PREFERENCES.find((p) => p.key === key);

  const isValid =
    uid && key && sig &&
    preference &&
    verifyUnsubscribeToken(uid, key, sig);

  if (!isValid) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center px-4">
        <div className="bg-white border border-black/8 rounded-2xl px-8 py-10 max-w-sm w-full text-center">
          <p className="text-3xl mb-4">🚫</p>
          <p className="font-semibold text-ink text-lg mb-2">Invalid link</p>
          <p className="text-sm text-ink-muted">This unsubscribe link is invalid or has expired.</p>
          <Link href="/" className="mt-6 inline-block text-sm font-semibold text-slate hover:underline">
            Go to dinnerclub →
          </Link>
        </div>
      </div>
    );
  }

  // Only looks. Some email programs open every link to scan it, so turning the
  // email off takes a tap on the button.
  const { data: user, error } = await createAdminClient()
    .from("users")
    .select("email_notifications")
    .eq("id", uid)
    .maybeSingle();
  if (error) throw new Error(`Couldn't load email settings: ${error.message}`);
  const isOff = (user?.email_notifications as Record<string, boolean> | null)?.[key] === false;

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center px-4">
      <div className="bg-white border border-black/8 rounded-2xl px-8 py-10 max-w-sm w-full text-center">
        {isOff ? (
          <>
            <p className="text-3xl mb-4">✓</p>
            <h1 className="font-semibold text-ink text-lg mb-2">These emails are off</h1>
            <p className="text-sm text-ink-muted mb-1">
              You won&apos;t get <strong>{preference.label}</strong> emails any more.
            </p>
            <p className="text-sm text-ink-muted mt-2">
              Changed your mind? Turn them back on in{" "}
              <Link href="/profile/emails" className="text-ink underline">
                your emails
              </Link>
              .
            </p>
          </>
        ) : (
          <>
            <p className="text-3xl mb-4">✉️</p>
            <h1 className="font-semibold text-ink text-lg mb-2">Stop these emails?</h1>
            <p className="text-sm text-ink-muted mb-6">
              <strong>{preference.label}</strong>: {preference.desc.charAt(0).toLowerCase() + preference.desc.slice(1).replace(/\?$/, "")}. Your other emails stay on.
            </p>
            {failed && (
              <p role="alert" className="text-red-700 text-sm mb-4">That didn&apos;t save. Try again.</p>
            )}
            <form action={stopEmails}>
              <input type="hidden" name="uid" value={uid} />
              <input type="hidden" name="key" value={key} />
              <input type="hidden" name="sig" value={sig} />
              <button type="submit" className="w-full bg-slate text-white font-bold py-3 rounded-xl hover:bg-slate-light transition-colors">
                Stop these emails
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
