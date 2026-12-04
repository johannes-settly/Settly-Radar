"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { serverAuth } from "@/lib/auth";

export async function signIn() {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY) redirect("/login?error=config");
  const h = await headers();
  const origin = h.get("origin") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const { data, error } = await (await serverAuth()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
  if (error || !data.url) redirect("/login?error=failed");
  redirect(data.url);
}

export async function signOut() {
  if (process.env.SUPABASE_PUBLISHABLE_KEY) await (await serverAuth()).auth.signOut();
  redirect("/login");
}
