import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/supabase/types";

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch (err) {
            // Only expected from a Server Component (middleware refreshes
            // the session on every request instead, so it's safe there) --
            // logged rather than fully silenced so a real failure (e.g. in
            // a Server Action, where this should never throw) is visible.
            console.warn("[supabase/server] cookie setAll failed:", err);
          }
        },
      },
    },
  );
}
