import { revalidateTag } from "next/cache";
import { RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";
import { isPushHour } from "@/lib/duo-push";
import { pushDuo, recordDuoRuns } from "@/lib/duo-push-run";
import { runIndCheck } from "@/lib/ind-check";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!supabaseConfigured()) return Response.json({ error: "Supabase is not configured" }, { status: 500 });

  const url = new URL(request.url);
  const now = new Date();
  if (!url.searchParams.has("force") && !isPushHour(now)) return Response.json({ skipped: "not 10:00 in Amsterdam", at: now.toISOString() });

  const db = supabaseClient();
  const dryRun = url.searchParams.has("dry-run");
  const collected = dryRun ? null : await runIndCheck(db, { now });
  const results = await pushDuo(db, { now, dryRun });
  const recordError = dryRun ? null : await recordDuoRuns(db, results, now, "cron");
  if (!dryRun) revalidateTag(RADAR_TAG, { expire: 0 });
  const failed = results.some((r) => r.status === "error") || collected?.status === "error" || Boolean(recordError);
  const body = { at: now.toISOString(), collected, results, recordError };
  console.log(JSON.stringify({ event: "sunday_run", ...body }));
  return Response.json(body, { status: failed ? 502 : 200 });
}
