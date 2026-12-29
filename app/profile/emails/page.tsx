import { redirect } from "next/navigation";
import TopBar from "@/components/TopBar";
import { EMAIL_PREFERENCES } from "@/lib/email-preferences";
import { loginPath } from "@/lib/return-path";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import EmailSwitches from "./EmailSwitches";

export const metadata = { title: "Your emails | dinnerclub" };

export default async function EmailsPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(loginPath("/profile/emails"));

  // Admin client: people's own sessions can't read this column
  const { data: me } = await createAdminClient().from("users").select("email_notifications").eq("id", user.id).maybeSingle();
  if (!me) redirect("/onboarding");

  return (
    <main className="min-h-dvh bg-surface flex flex-col">
      <TopBar title="Your emails" back="/profile" />
      <div className="flex-1 w-full max-w-2xl mx-auto px-5 pt-5 pb-10 flex flex-col gap-6">
        <p className="text-ink-muted">Turn off what you don&apos;t need. Changes save right away.</p>
        <EmailSwitches off={EMAIL_PREFERENCES.filter(({ key }) => me.email_notifications?.[key] === false).map(({ key }) => key)} />
        <p className="text-[15px] text-ink-muted">Invites from friends always reach you.</p>
      </div>
    </main>
  );
}
