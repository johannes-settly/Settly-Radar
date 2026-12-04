import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Bar, Card, ORIGIN_LABEL, Owner, SignalChip, Stat, StatusPill } from "@/components/ledger";
import { NoData } from "@/components/no-data";
import { loadTables } from "@/lib/db";
import { date, euro, num, shortName } from "@/lib/format";
import { latestRun, typeIndex, weigh } from "@/lib/queries";

export const metadata: Metadata = { title: "Company" };

const REASON: Record<string, string> = {
  customer: "Customer",
  open_deal: "Open deal",
  partner: "Partner",
  amplemarket_list: "Already in Amplemarket",
  no_sponsor: "Not a recognised sponsor",
  manual: "Excluded by hand",
};

export default function Page({ params }: PageProps<"/companies/[id]">) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse rounded-[14px] bg-white/60" />}>
      <Company params={params} />
    </Suspense>
  );
}

async function Company({ params }: { params: Promise<{ id: string }> }) {
  const id = decodeURIComponent((await params).id);
  const loaded = await loadTables();
  const t = loaded.tables;
  const run = latestRun(t);
  if (!run || loaded.error) return <NoData loaded={loaded} />;
  const company = t.companies.find((c) => c.id === id);
  if (!company) notFound();

  const types = typeIndex(t);
  const runs = new Map(t.runs.map((r) => [r.id, r]));
  const rows = t.run_rows.filter((r) => r.company_id === id).sort((a, b) => (runs.get(b.run_id)?.week_of ?? "").localeCompare(runs.get(a.run_id)?.week_of ?? ""));
  const now = rows.find((r) => r.run_id === run.id) ?? rows[0];
  const signals = t.signals
    .filter((s) => s.company_id === id)
    .map((s) => weigh(s, run.week_of, types))
    .sort((a, b) => b.detected_at.localeCompare(a.detected_at));
  const pushes = t.pushes.filter((p) => p.company_id === id).sort((a, b) => b.pushed_at.localeCompare(a.pushed_at));
  const sequences = t.amplemarket_sequences.filter((s) => s.company_id === id && s.origin === "duo").sort((a, b) => b.created_at.localeCompare(a.created_at));
  const exclusions = t.exclusions.filter((e) => e.company_id === id);
  const fitMax = Math.max(...(now?.fit_parts ?? []).map((p) => p.points), 1);

  return (
    <div className="grid gap-5">
      <Link href="/companies" className="inline-flex w-fit items-center gap-1.5 text-[13px] text-ink-3 hover:text-ink">
        <ArrowLeft className="size-3.5" aria-hidden />
        Companies
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">{shortName(company.name)}</h1>
            <StatusPill status={now?.status ?? "none"} />
          </div>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[13.5px] text-ink-3">
            {company.domain ? (
              <a href={`https://${company.domain}`} target="_blank" rel="noreferrer" className="font-mono text-[12.5px] text-forest hover:text-forest-deep">
                {company.domain}
              </a>
            ) : null}
            <span>{[company.city, company.province].filter(Boolean).join(", ") || "Location unknown"}</span>
            <span>{company.employees != null ? `${num(company.employees)} staff` : "Staff unknown"}</span>
            {company.kvk_number ? <span className="font-mono text-[12.5px]">KvK {company.kvk_number}</span> : null}
            {company.ind_sponsor ? <span>IND recognised sponsor</span> : null}
          </p>
          {company.origins.length ? <p className="mt-1 text-[12.5px] text-ink-3">Found via {company.origins.map((o) => ORIGIN_LABEL[o] ?? o).join(", ")}</p> : null}
        </div>
        {company.linkedin_url ? (
          <a href={company.linkedin_url} target="_blank" rel="noreferrer" className="press inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-white px-3 py-2 text-[13px] font-medium text-ink-2 hover:bg-row">
            LinkedIn
            <ExternalLink className="size-3.5" aria-hidden />
          </a>
        ) : null}
      </header>

      {now?.reason ? <p className="rounded-[12px] border border-line bg-white px-4 py-3 text-[13.5px] text-ink-2">{now.reason}</p> : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 content-start gap-5">
          <Card>
            <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
              <Stat label="Priority" value={now ? Number(now.priority).toFixed(2) : "n/a"} sub={now?.rank ? `Rank ${now.rank} this week` : "Not ranked"} />
              <Stat label="Fit" value={now?.fit ?? "n/a"} sub="Out of 100" />
              <Stat label="Timing" value={now ? Number(now.timing).toFixed(2) : "n/a"} sub="Sum of signal weights" />
              <Stat label="Signals" value={signals.length} sub={`${signals.filter((s) => s.weight >= 0.05).length} still carry weight`} />
            </div>
          </Card>

          <Card title="Signal timeline" note={`Weight is strength halved every half-life, as of ${date(run.week_of)}.`}>
            {signals.length ? (
              <ol className="relative grid gap-0 border-l border-line pl-5">
                {signals.map((s) => (
                  <li key={s.id} className="relative py-2.5">
                    <span aria-hidden className="absolute -left-[25px] top-[15px] size-2 rounded-full bg-forest ring-4 ring-white" style={{ opacity: Math.max(0.25, Math.min(1, s.weight / Math.max(s.strength, 0.01))) }} />
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11.5px] text-ink-3">{date(s.detected_at)}</span>
                      <SignalChip grp={s.grp} title={s.typeName}>
                        {s.code ?? s.typeName}
                      </SignalChip>
                      <span className="text-[12px] text-ink-3">{s.typeName}</span>
                    </div>
                    <div className="mt-1 flex items-start justify-between gap-4">
                      <p className="text-[13.5px] leading-snug text-ink-2">{s.label}</p>
                      <span className="flex shrink-0 items-center gap-3">
                        <span className="w-20">
                          <Bar value={s.weight} max={1} />
                        </span>
                        <span className="w-9 text-right font-mono text-[11.5px] text-ink-3">{s.weight.toFixed(2)}</span>
                        {s.source_url ? (
                          <a href={s.source_url} target="_blank" rel="noreferrer" aria-label="Open source" className="text-forest hover:text-forest-deep">
                            <ExternalLink className="size-3.5" />
                          </a>
                        ) : (
                          <span className="size-3.5" />
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-ink-4">
                      {s.age} days old, strength {s.strength}, half-life {s.half_life_days} days
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-[13px] text-ink-3">No signals detected for this company yet.</p>
            )}
          </Card>

          <Card title="Run history" note="How this company scored in each weekly run.">
            {rows.length ? (
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[520px] text-[13px]">
                <thead>
                  <tr className="text-left font-display text-[12px] text-ink-3">
                    {["Week of", "Status", "Fit", "Timing", "Priority", "Rank"].map((h) => (
                      <th key={h} className="border-b border-line px-2 pb-2 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.run_id} className="border-b border-row last:border-0">
                      <td className="px-2 py-2">{date(runs.get(r.run_id)?.week_of)}</td>
                      <td className="px-2 py-2">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="px-2 py-2 font-mono text-[12px]">{r.fit}</td>
                      <td className="px-2 py-2 font-mono text-[12px]">{Number(r.timing).toFixed(2)}</td>
                      <td className="px-2 py-2 font-mono text-[12px]">{Number(r.priority).toFixed(2)}</td>
                      <td className="px-2 py-2 font-mono text-[12px]">{r.rank ?? r.re_rank ?? "n/a"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            ) : (
              <p className="text-[13px] text-ink-3">Not in a weekly run yet. It gets scored once a signal puts it on the candidate list.</p>
            )}
          </Card>
        </div>

        <aside className="grid content-start gap-5">
          <Card title="Fit points">
            {now?.fit_parts.length ? (
              <ul className="grid gap-2.5">
                {now.fit_parts.map((p) => (
                  <li key={p.label} className="grid gap-1">
                    <span className="flex justify-between text-[12.5px]">
                      <span className="text-ink-2">{p.label}</span>
                      <span className="font-mono text-ink-3">+{p.points}</span>
                    </span>
                    <Bar value={p.points} max={fitMax} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-3">No fit breakdown in this run.</p>
            )}
          </Card>

          <Card title="HubSpot">
            <dl className="grid grid-cols-[110px_minmax(0,1fr)] gap-y-2 text-[13px]">
              <dt className="text-ink-3">Owner</dt>
              <dd>
                <Owner name={now?.owner ?? company.hubspot_owner} suggested={now?.owner_source === "round_robin"} />
              </dd>
              <dt className="text-ink-3">Stage</dt>
              <dd>{company.hubspot_stage ?? <span className="text-ink-4">No deal</span>}</dd>
              <dt className="text-ink-3">Deal</dt>
              <dd className="font-mono text-[12.5px]">{company.deal_amount ? euro(company.deal_amount) : <span className="font-sans text-ink-4">None</span>}</dd>
              <dt className="text-ink-3">Last contact</dt>
              <dd>{company.hubspot_last_contacted ? date(company.hubspot_last_contacted) : <span className="text-ink-4">Never</span>}</dd>
              <dt className="text-ink-3">Cooldown</dt>
              <dd>{company.cooldown_until ? `Until ${date(company.cooldown_until)}` : <span className="text-ink-4">None</span>}</dd>
            </dl>
          </Card>

          <Card title="Pushed to Amplemarket">
            {pushes.length ? (
              <ul className="grid gap-2 text-[13px]">
                {pushes.map((p) => (
                  <li key={p.id} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate text-ink-2">{p.list_name ?? (p.channel === "duo" ? "Duo flow" : "Lead list")}</span>
                    <span className="shrink-0 font-mono text-[11.5px] text-ink-3">{date(p.pushed_at.slice(0, 10))}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-3">Never pushed.</p>
            )}
          </Card>

          <Card title="Amplemarket Duo" note="Duo picks a rep turned into a sequence.">
            {sequences.length ? (
              <ul className="grid gap-3 text-[13px]">
                {sequences.map((q) => (
                  <li key={q.id} className="grid gap-0.5">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 text-ink-2">{q.reason ?? "No reason given"}</span>
                      {q.url ? (
                        <a href={q.url} target="_blank" rel="noreferrer" aria-label="Open sequence in Amplemarket" className="mt-0.5 shrink-0 text-forest hover:text-forest-deep">
                          <ExternalLink className="size-3.5" />
                        </a>
                      ) : null}
                    </span>
                    <span className="text-[11.5px] text-ink-3">
                      {[q.status, q.owner, date(q.created_at.slice(0, 10))].filter(Boolean).join(" · ")}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-3">No Duo sequence for this company.</p>
            )}
          </Card>

          {exclusions.length ? (
            <Card title="Excluded">
              <ul className="grid gap-2 text-[13px]">
                {exclusions.map((e) => (
                  <li key={e.id}>
                    <span className="font-medium">{REASON[e.reason] ?? e.reason}</span>
                    {e.detail ? <span className="block text-[12px] text-ink-3">{e.detail}</span> : null}
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
