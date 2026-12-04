"use server";

import { currentAdmin } from "@/lib/auth";
import { updateTag } from "next/cache";
import { RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";
import { checkPatch, type SignalPatch } from "@/lib/signal-patch";

export type { SignalPatch };

export type SaveResult = { ok: true; updatedAt: string } | { ok: false; error: string };

export async function saveSignal(code: string, patch: SignalPatch): Promise<SaveResult> {
  if (!(await currentAdmin())) return { ok: false, error: "Sign in as a Radar admin first." };
  if (!supabaseConfigured()) return { ok: false, error: "Supabase is not configured, so settings cannot be saved." };
  const values = checkPatch(code, patch);
  if (typeof values === "string") return { ok: false, error: values };
  const { data, error } = await supabaseClient().from("signal_types").update(values).eq("code", code).select("updated_at").single();
  if (error) {
    const missing = /column|schema cache/i.test(error.message);
    return { ok: false, error: missing ? "The database is missing the signal config columns. Run supabase/migrations/20261204100000_signal_config.sql first." : `Could not save: ${error.message}` };
  }
  updateTag(RADAR_TAG);
  return { ok: true, updatedAt: (data as { updated_at: string }).updated_at };
}
