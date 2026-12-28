import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Service role client — bypasses RLS. Server-side only. Never expose to client.
export function createAdminClient() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      // Next.js caches fetches made before cookies() is read, which would serve stale rows
      global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
    }
  );
}
