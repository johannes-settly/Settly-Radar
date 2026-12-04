// Pull every Amplemarket sequence: Duo picks become signals on our companies, manual sequences are listed.
// Usage: npm run sync:amplemarket -- [--dry-run]
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { syncAmplemarket } from "../lib/amplemarket-sync.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch {}

const { SUPABASE_URL, SUPABASE_SECRET_KEY, AMPLEMARKET_API_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY || !AMPLEMARKET_API_KEY) {
  console.error("Set SUPABASE_URL, SUPABASE_SECRET_KEY and AMPLEMARKET_API_KEY in the repo's .env first.");
  process.exit(1);
}

const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
syncAmplemarket(db, AMPLEMARKET_API_KEY, { dryRun: process.argv.includes("--dry-run") })
  .then((s) => console.log(s))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
