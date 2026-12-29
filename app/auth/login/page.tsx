import { Suspense } from "react";
import { loadInviteCard } from "@/lib/invite-card";
import { safeReturnPath } from "@/lib/return-path";
import LoginScreen from "./LoginScreen";

export const metadata = { title: "Log in | dinnerclub" };

const PROBLEMS: Record<string, string> = {
  auth_failed: "That didn't sign you in. If you just confirmed your email, log in to continue.",
  invite_expired: "That invite link has expired. Ask for a new one.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const params = await searchParams;
  const next = safeReturnPath(typeof params.next === "string" ? params.next : null);
  const code = typeof params.error === "string" ? params.error : null;
  const problem = code === "auth_failed" && next === "/auth/reset-password"
    ? "That link didn't work. Ask for a new one, and open it in this browser."
    : code && (PROBLEMS[code] ?? "That didn't work. Try again.");
  return (
    <Suspense>
      <LoginScreen next={next} invite={await loadInviteCard(next)} problem={problem} />
    </Suspense>
  );
}
