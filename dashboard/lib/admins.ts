import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

type CookieJar = {
  getAll: () => { name: string; value: string }[];
  setAll: (cookies: { name: string; value: string; options?: object }[]) => void;
};

export function authClient(jar: CookieJar) {
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, { cookies: jar });
}

export async function isAdmin(email: string | null | undefined) {
  if (!email) return false;
  const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.from("admins").select("email").eq("email", email.toLowerCase()).maybeSingle();
  return !error && Boolean(data);
}
