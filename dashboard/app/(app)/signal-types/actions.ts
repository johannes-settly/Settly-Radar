"use server";

import { currentAdmin } from "@/lib/auth";
import { updateTag } from "next/cache";
import { RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";
import { checkPatch, type SignalPatch } from "@/lib/signal-patch";
import { postSignal, samplePayload, weekOf } from "@/lib/duo-push";
import { DUO_WEBHOOK_ENV, SIGNAL_TYPES } from "@/lib/signal-types";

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

export type TestResult = { ok: true; at: string } | { ok: false; error: string };

export async function testDuo(code: string): Promise<TestResult> {
  if (!(await currentAdmin())) return { ok: false, error: "Sign in as a Radar admin first." };
  const type = SIGNAL_TYPES.find((t) => t.code === code);
  const env = type?.duo_agent ? DUO_WEBHOOK_ENV[type.duo_agent] : undefined;
  if (!type?.kind || !env) return { ok: false, error: "This signal has no Duo agent." };
  const url = process.env[env];
  if (!url) return { ok: false, error: `${env} is not set on this server.` };
  try {
    await postSignal(url, samplePayload(type.kind, weekOf(new Date())));
    return { ok: true, at: new Date().toISOString() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "The test did not reach Duo." };
  }
}
