import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// Demo mode has no sign-in, so it only ever runs on a developer's own machine.
export const isDemo = !url && (process.env.NODE_ENV !== "production" || process.env.PRACTICE_MODE?.trim() === "1");

export async function createClient() {
  if (!url || !key) throw new Error("Supabase is not configured: set the two variables in .env.example");
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Pages cannot set cookies. proxy.ts refreshes the session instead.
        }
      },
    },
  });
}
