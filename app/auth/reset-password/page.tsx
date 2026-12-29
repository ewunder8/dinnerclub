"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import MessagePage from "@/components/MessagePage";
import PasswordField from "@/components/PasswordField";
import { mainButton } from "@/components/styles";
import { newPasswordProblem, signInProblem, TRY_AGAIN } from "@/lib/sign-in";
import { createClient } from "@/lib/supabase/client";

const LONGEST_WAIT_MS = 4000;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ready" | "ended">("checking");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The link signs them in first. That can land a moment after the page does
  useEffect(() => {
    const { auth } = createClient();
    const { data: { subscription } } = auth.onAuthStateChange((_event, session) => { if (session) setState("ready"); });
    auth.getSession().then(({ data: { session } }) => { if (session) setState("ready"); });
    const giveUp = setTimeout(() => setState((now) => (now === "checking" ? "ended" : now)), LONGEST_WAIT_MS);
    return () => { subscription.unsubscribe(); clearTimeout(giveUp); };
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const short = newPasswordProblem(password);
    if (short) return setError(short);
    setSaving(true);
    setError(null);
    const problem = await createClient().auth.updateUser({ password }).then(({ error }) => error && signInProblem(error), () => TRY_AGAIN);
    if (!problem) return router.replace("/dashboard");
    setError(problem);
    setSaving(false);
  };

  if (state === "checking") return <MessagePage title="One moment" message="Checking your link." />;
  if (state === "ended") {
    return (
      <MessagePage title="This link has stopped working" message="Reset links only work once, and not for long.">
        <a href="/auth/login?view=forgot" className={mainButton}>Email me a new one</a>
      </MessagePage>
    );
  }
  return (
    <MessagePage title="Pick a new password" message="You'll use it the next time you log in.">
      <form onSubmit={save} className="w-full flex flex-col gap-5">
        <PasswordField label="New password" value={password} onChange={setPassword} isNew hint="At least 6 characters." />
        <p role="alert" className="text-red-700 empty:hidden">{error}</p>
        <button type="submit" disabled={saving} className={mainButton}>{saving ? "Saving…" : "Save my password"}</button>
      </form>
    </MessagePage>
  );
}
