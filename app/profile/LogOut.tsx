"use client";

import { useRouter } from "next/navigation";
import { textLink } from "@/components/styles";
import { createClient } from "@/lib/supabase/client";

export default function LogOut() {
  const router = useRouter();
  const logOut = async () => {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  };
  return <button type="button" onClick={logOut} className={textLink}>Log out</button>;
}
