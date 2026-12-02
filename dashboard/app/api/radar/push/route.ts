import { connection, type NextRequest } from "next/server";
import {
  AmplemarketError,
  appendPush,
  config,
  createLeadList,
  findPeopleFor,
  getLeadList,
  latestWeek,
  leadsFor,
  ownerOf,
  readPushLog,
  recentlyPushed,
  type Person,
} from "@/lib/push";

type Body = { owner?: string; limit?: number; dryRun?: boolean };

function fail(status: number, error: string) {
  return Response.json({ error }, { status });
}

export async function POST(request: NextRequest) {
  await connection();
  const body: Body = await request.json().catch(() => ({}));
  const week = await latestWeek();
  if (!week) return fail(404, "This week’s list has not been built on this machine.");

  const cfg = config();
  const pushed = recentlyPushed(await readPushLog());
  const ranked = week.rows.filter((r) => r.rank).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const owned = body.owner && body.owner !== "all" ? ranked.filter((r) => ownerOf(r) === body.owner) : ranked;
  const fresh = owned.filter((r) => !pushed.has(r.key));
  const picked = body.limit && body.limit > 0 ? fresh.slice(0, body.limit) : fresh;
  const ready = Boolean(cfg.apiKey && cfg.owner);
  let people = new Map<string, Person[]>();
  if (cfg.apiKey && picked.length) {
    try {
      people = await findPeopleFor(picked, cfg.perCompany);
    } catch (e) {
      return fail(e instanceof AmplemarketError ? 502 : 500, e instanceof Error ? e.message : "People search failed.");
    }
  }
  const leads = leadsFor(picked, people, week.summary.week_of);
  const scope = body.owner && body.owner !== "all" ? body.owner : "all owners";
  const listName = `Radar · week of ${week.summary.week_of} · ${scope}${body.limit ? ` · test ${picked.length}` : ""}`;

  const preview = {
    listName,
    weekOf: week.summary.week_of,
    companies: picked.map((r) => ({
      key: r.key,
      name: r.name,
      rank: r.rank,
      whyNow: r.signals[0]?.label ?? "",
      people: (people.get(r.key) ?? []).map(({ name, title }) => ({ name, title })),
    })),
    skipped: owned.length - fresh.length,
    perCompany: cfg.perCompany,
    leads: leads.length,
    ready,
    missing: [!cfg.apiKey && "AMPLEMARKET_API_KEY", !cfg.owner && "AMPLEMARKET_OWNER_EMAIL"].filter(Boolean),
  };
  if (body.dryRun) return Response.json(preview);

  if (!preview.ready) return fail(400, `Add ${preview.missing.join(" and ")} to the .env file in the project root, then restart the dev server.`);
  if (!picked.length) return fail(400, "Nothing left to push: every company on this list was pushed in the last 90 days.");
  const withPeople = picked.filter((r) => people.get(r.key)?.length);
  if (!leads.length) return fail(400, "Amplemarket found no HR or recruitment people in the Netherlands for these companies.");

  try {
    const list = await createLeadList(listName, cfg.owner, leads);
    const id = String(list?.id ?? list?.lead_list?.id ?? "");
    if (!id) return fail(502, "Amplemarket accepted the request but returned no list id.");
    await appendPush({
      at: new Date().toISOString(),
      week_of: week.summary.week_of,
      list_id: id,
      list_name: listName,
      owner: scope,
      people_per_company: cfg.perCompany,
      companies: withPeople.map((r) => ({ key: r.key, name: r.name, domain: r.domain })),
    });
    return Response.json({ ...preview, id, status: list?.status ?? "queued", sent: withPeople.length });
  } catch (e) {
    if (e instanceof AmplemarketError) return fail(e.status === 401 || e.status === 402 ? e.status : 502, e.message);
    return fail(502, "Could not reach Amplemarket.");
  }
}

export async function GET(request: NextRequest) {
  await connection();
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return fail(400, "Missing list id.");
  if (!config().apiKey) return fail(400, "Add AMPLEMARKET_API_KEY to the .env file in the project root.");
  try {
    const list = await getLeadList(id);
    return Response.json({
      id,
      status: list?.status ?? "unknown",
      leads: Array.isArray(list?.leads) ? list.leads.length : 0,
      more: Boolean(list?._links?.next?.href),
    });
  } catch (e) {
    if (e instanceof AmplemarketError) return fail(502, e.message);
    return fail(502, "Could not reach Amplemarket.");
  }
}
