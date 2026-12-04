// Load the full IND base and the ICP sheet into Supabase companies. Only adds companies that are missing,
// so the weekly run (npm run load) stays the one that refreshes companies with signals.
// Usage: npm run load:base -- [--dry-run]
import { readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { buildBase, matchIcp, parseCsv } from "../lib/base.ts";
import type { CompanyRow } from "../lib/types.ts";

const ROOT = path.join(import.meta.dirname, "..", "..");
const DATA = path.join(ROOT, "data");
try {
  process.loadEnvFile(path.join(ROOT, ".env"));
} catch {}
const dryRun = process.argv.includes("--dry-run");

const csv = async (...p: string[]) => parseCsv(await readFile(path.join(DATA, ...p), "utf8"));
async function latest(dir: string, re: RegExp) {
  const f = (await readdir(path.join(DATA, dir))).filter((x) => re.test(x)).sort().at(-1);
  if (!f) throw new Error(`No file matching ${re} in data/${dir}`);
  return f;
}

async function main() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the repo's .env first.");
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  const statusFile = await latest("radar", /^duo_base_status_\d{4}-\d{2}-\d{2}\.csv$/);
  const sheetFile = await latest("icp", /^score_accounts_\d{4}-\d{2}-\d{2}\.csv$/);
  const base = buildBase(await csv("tam", "tam_v0.csv"), await csv("radar", statusFile), await csv("tam", "tam_hubspot_match.csv"));
  const aliases = await csv("icp", "aliases.csv").catch(() => []);

  const existing: CompanyRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from("companies").select("*").range(from, from + 999);
    if (error) throw new Error(`companies: ${error.message}`);
    existing.push(...(data as CompanyRow[]));
    if (data.length < 1000) break;
  }
  const have = new Map(existing.map((c) => [c.id, c]));
  const newBase = base.filter((c) => !have.has(c.id));
  const known = [...existing, ...newBase];

  const { matches, created } = matchIcp(await csv("icp", sheetFile), known, aliases, new Set(existing.map((c) => c.id)));
  const byId = new Map(known.map((c) => [c.id, c]));
  const tagged = [...new Set(matches.filter((m) => m.how !== "new").map((m) => m.id))]
    .map((id) => byId.get(id)!)
    .filter((c) => !c.origins.includes("icp_sheet"));

  const report = path.join(DATA, "icp", sheetFile.replace("score_accounts", "icp_match"));
  await writeFile(report, ["name,domain,company_id,how", ...matches.map((m) => [m.name, m.domain ?? "", m.id, m.how].map((v) => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n") + "\n");

  const how = Object.fromEntries(["domain", "alias", "name", "new"].map((k) => [k, matches.filter((m) => m.how === k).length]));
  console.log(`IND base: ${base.length} rows, ${newBase.length} not in Supabase yet (${existing.length} already there).`);
  console.log(`ICP sheet ${sheetFile}: ${matches.length} rows`, how, `-> tag ${tagged.length}, add ${created.length}.`);
  console.log(`Match report: ${path.relative(ROOT, report)}`);
  if (dryRun) return;

  const chunks = <T>(xs: T[], n = 500) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));
  for (const c of chunks([...newBase, ...created])) {
    const { error } = await db.from("companies").upsert(c, { onConflict: "id", ignoreDuplicates: true });
    if (error) throw new Error(`companies insert: ${error.message}`);
  }
  for (const c of chunks(tagged.map((t) => ({ id: t.id, name: t.name, origins: [...t.origins, "icp_sheet"] })))) {
    const { error } = await db.from("companies").upsert(c, { onConflict: "id" });
    if (error) throw new Error(`companies tag: ${error.message}`);
  }
  const { count } = await db.from("companies").select("id", { count: "exact", head: true });
  console.log(`Done. Supabase now has ${count} companies.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
