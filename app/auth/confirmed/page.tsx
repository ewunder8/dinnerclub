import MessagePage from "@/components/MessagePage";
import { mainButton } from "@/components/styles";
import { safeReturnPath } from "@/lib/return-path";

export const metadata = { title: "Email confirmed | dinnerclub" };

export default async function ConfirmedPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  const { next } = await searchParams;
  return (
    <MessagePage title="Your email is confirmed" message="Three quick questions, and your place at the table is set.">
      <a href={safeReturnPath(typeof next === "string" ? next : null, "/onboarding")} className={mainButton}>Set up my card</a>
    </MessagePage>
  );
}
