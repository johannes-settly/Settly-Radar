import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { connection, type NextRequest } from "next/server";
import { AGENTS, PER_AGENT_WEEK, candidates, payload, postSignal, samplePayload, webhook, type AgentKey } from "@/lib/duo";
import { DATA, appendPush, latestWeek, readPushLog, recentlyPushed } from "@/lib/push";

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

async function baseStats() {
  const files = (await readdir(path.join(DATA, "radar"))).filter((f) => /^duo_base_\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  const f = files.at(-1);
  return f ? JSON.parse(await readFile(path.join(DATA, "radar", f), "utf8")) : null;
}

export async function GET() {
  await connection();
  const week = await latestWeek();
  if (!week) return fail(404, "This week’s list has not been built on this machine.");
  const pushed = recentlyPushed(await readPushLog());
  const byAgent = candidates(week, pushed);
  return Response.json({
    weekOf: week.summary.week_of,
    perAgent: PER_AGENT_WEEK,
    base: await baseStats(),
    agents: AGENTS.map((a) => ({
      key: a.key,
      label: a.label,
      why: a.why,
      env: a.env,
      configured: Boolean(webhook(a.key)),
      ready: byAgent[a.key].length,
      companies: byAgent[a.key].slice(0, PER_AGENT_WEEK).map((r) => ({
        key: r.key,
        name: r.name,
        whyNow: a.key === "reengage" ? r.reason : r.signals[0]?.label ?? "",
      })),
    })),
  });
}

export async function POST(request: NextRequest) {
  await connection();
  const body: { agent?: AgentKey; mode?: "test" | "send"; limit?: number } = await request.json().catch(() => ({}));
  const agent = AGENTS.find((a) => a.key === body.agent);
  if (!agent) return fail(400, "Unknown agent.");
  const url = webhook(agent.key);
  if (!url) return fail(400, `Add ${agent.env} to the .env file in the project root, then restart the dev server.`);
  const week = await latestWeek();
  if (!week) return fail(404, "This week’s list has not been built on this machine.");

  try {
    if (body.mode === "test") {
      await postSignal(url, samplePayload(agent.key, week.summary.week_of));
      return Response.json({ sent: 0, test: true });
    }
    const pushed = recentlyPushed(await readPushLog());
    const limit = body.limit && body.limit > 0 ? Math.min(body.limit, PER_AGENT_WEEK) : PER_AGENT_WEEK;
    const picked = candidates(week, pushed)[agent.key].slice(0, limit);
    if (!picked.length) return fail(400, "No companies for this agent this week.");
    const sent: typeof picked = [];
    let error = "";
    for (const r of picked) {
      try {
        await postSignal(url, payload(r, agent.key, week.summary.week_of));
        sent.push(r);
      } catch (e) {
        error = e instanceof Error ? e.message : "Duo did not accept the signal.";
        break;
      }
    }
    if (sent.length) {
      await appendPush({
        at: new Date().toISOString(),
        week_of: week.summary.week_of,
        list_id: `duo:${agent.key}`,
        list_name: agent.label,
        owner: "duo",
        channel: "duo",
        companies: sent.map((r) => ({ key: r.key, name: r.name, domain: r.domain })),
      });
    }
    if (error) return fail(502, `${sent.length} of ${picked.length} sent, then: ${error}`);
    return Response.json({ sent: sent.length });
  } catch (e) {
    return fail(502, e instanceof Error ? e.message : "Could not reach Duo.");
  }
}
