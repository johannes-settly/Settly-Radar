// Send this week's Settly signals to their Duo Custom API agents (the Sunday cron does the same).
// Usage: npm run push:duo -- [--dry-run] [--test] [--only S01] [--limit 1]
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { pushDuo, recordDuoRuns } from "../lib/duo-push-run.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch {}

const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the repo's .env first.");
  process.exit(1);
}

const args = process.argv.slice(2);
const only = args.includes("--only") ? args[args.indexOf("--only") + 1]?.split(",") : undefined;
const db = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const limit = args.includes("--limit") ? Number(args[args.indexOf("--limit") + 1]) : undefined;
const now = new Date();
pushDuo(db, { now, dryRun: args.includes("--dry-run"), test: args.includes("--test"), codes: only, limit })
  .then(async (r) => {
    console.log(JSON.stringify(r, null, 2));
    const recordError = await recordDuoRuns(db, r, now, "manual");
    if (recordError) console.error(recordError);
    if (r.some((x) => x.status === "error")) process.exit(1);
  })
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
