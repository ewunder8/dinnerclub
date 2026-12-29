import { createAdminClient } from "@/lib/supabase/admin";
import { verifyUnsubscribeToken } from "@/lib/unsubscribe";
import { EMAIL_PREFERENCES } from "@/lib/email-preferences";
import Link from "next/link";
import LinkProblem from "@/components/LinkProblem";
import MessagePage from "@/components/MessagePage";
import { mainButton, textLink } from "@/components/styles";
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
    return <LinkProblem title="This link doesn't work" message="Open it again from the newest email, or log in and choose your emails there." action={{ href: "/profile/emails", label: "Choose your emails" }} />;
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

  if (isOff) {
    return (
      <MessagePage title="These emails are off" message={<>You won&apos;t get <strong>{preference.label}</strong> emails any more.</>}>
        <Link href="/profile/emails" className={textLink}>Changed your mind? Choose your emails</Link>
      </MessagePage>
    );
  }
  const what = preference.desc.charAt(0).toLowerCase() + preference.desc.slice(1).replace(/[.?]$/, "");
  return (
    <MessagePage title="Stop these emails?" message={<><strong>{preference.label}</strong>: {what}. Your other emails stay on.</>}>
      {failed && <p role="alert" className="text-red-700">That didn&apos;t save. Try again.</p>}
      <form action={stopEmails} className="w-full">
        <input type="hidden" name="uid" value={uid} />
        <input type="hidden" name="key" value={key} />
        <input type="hidden" name="sig" value={sig} />
        <button type="submit" className={mainButton}>Stop these emails</button>
      </form>
    </MessagePage>
  );
}
