import { revalidateTag } from "next/cache";
import { RADAR_TAG, supabaseClient, supabaseConfigured } from "@/lib/db";
import { isPushHour } from "@/lib/duo-push";
import { pushDuo } from "@/lib/duo-push-run";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (!supabaseConfigured()) return Response.json({ error: "Supabase is not configured" }, { status: 500 });

  const url = new URL(request.url);
  const now = new Date();
  if (!url.searchParams.has("force") && !isPushHour(now)) return Response.json({ skipped: "not 10:00 in Amsterdam", at: now.toISOString() });

  const results = await pushDuo(supabaseClient(), { now, dryRun: url.searchParams.has("dry-run") });
  if (results.some((r) => r.sent.length)) revalidateTag(RADAR_TAG, { expire: 0 });
  const failed = results.some((r) => r.status === "error");
  return Response.json({ at: now.toISOString(), results }, { status: failed ? 502 : 200 });
}
