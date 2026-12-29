import type { User } from "@supabase/supabase-js";

const text = (value: unknown) => (typeof value === "string" && value ? value : null);

/** The name and photo that came along with a Google login */
export function googleProfile({ user_metadata: from }: Pick<User, "user_metadata">) {
  return { name: text(from?.full_name) ?? text(from?.name), photo: text(from?.avatar_url) ?? text(from?.picture) };
}
