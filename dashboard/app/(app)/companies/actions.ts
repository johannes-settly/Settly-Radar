"use server";

import { currentAdmin } from "@/lib/auth";
import { updateTag } from "next/cache";
import { syncAmplemarket } from "@/lib/amplemarket-sync";
import { RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";

export type SyncResult = { ok: true; duo: number; matched: number; created: number; manual: number } | { ok: false; error: string };

export async function syncNow(): Promise<SyncResult> {
  if (!(await currentAdmin())) return { ok: false, error: "Sign in as a Radar admin first." };
  if (!supabaseConfigured()) return { ok: false, error: "Supabase is not configured." };
  const key = process.env.AMPLEMARKET_API_KEY;
  if (!key) return { ok: false, error: "AMPLEMARKET_API_KEY is missing from .env." };
  try {
    const s = await syncAmplemarket(supabaseClient(), key);
    updateTag(RADAR_TAG);
    return { ok: true, duo: s.duo, matched: s.matched, created: s.created, manual: s.manual };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Sync failed.";
    return { ok: false, error: /schema cache|column|amplemarket_sequences/i.test(msg) ? "The database is missing the sync tables. Run supabase/migrations/20261204130000_amplemarket_sync.sql first." : msg };
  }
}
