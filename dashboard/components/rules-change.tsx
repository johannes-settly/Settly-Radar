"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react";
import { cn } from "cn";
import { fmt } from "@/lib/format";
import type { BacktestWin, ComparePayload, CompareMove } from "@/lib/radar";

const EUR = new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const K = (n: number) => `€${Math.round(n / 1000)}k`;

const STATUS: Record<string, string> = {
  list: "on the list",
  cooldown: "resting",
  attempt: "attempt running",
  reengage: "re-engage lane",
  wait: "no signal yet",
  out: "left out",
};

function v1Adds(w: BacktestWin) {
  const notes: string[] = [];
  if (w.pre_sponsor_v1) notes.push("Scored as a future sponsor instead of 0 IND points");
  if (w.reengage_lead_days) notes.push(`Re-engage lane flags the quiet deal ${Math.round(w.reengage_lead_days / 30)} months before the attempt that won`);
  if (w.gate_v1_at_reply) {
    const day = w.gate_v1_at_reply.match(/day (\d+)/)?.[1];
    const back = w.gate_v0_at_reply?.match(/back on (\d{4}-\d{2}-\d{2})/)?.[1];
    notes.push(`On the day they replied, v1 said “attempt day ${day} of 90, keep going”; v0 said “contacted, back on ${back}”`);
  }
  return notes.join(". ") || "Same call; sponsor points drop from 40 to 30";
}

export function RulesChange() {
  const [data, setData] = useState<ComparePayload | null | "missing">(null);

  useEffect(() => {
    let live = true;
    fetch("/api/radar/compare")
      .then(async (res) => live && setData(res.ok ? await res.json() : "missing"))
      .catch(() => live && setData("missing"));
    return () => {
      live = false;
    };
  }, []);

  if (data === "missing") return null;
  if (data === null) return <div className="mt-12 h-64 animate-pulse rounded-xl bg-muted" />;
  const { compare: c, backtest: b } = data;

  return (
    <section className="mt-14" aria-labelledby="rules-change">
      <h2 id="rules-change" className="font-display text-[26px] font-semibold tracking-[-0.01em] text-strong text-balance">
        What the v1 rules changed
      </h2>
      <p className="mt-2 max-w-[72ch] leading-relaxed text-muted-foreground text-pretty">
        v1 follows the backtest on the last 12 months of wins: companies that are not a sponsor yet score as a future sponsor, there is no staff
        floor, new foreign entrants and quiet HubSpot deals get their own signals, and an attempt runs 90 days from the first email before a 90-day rest.
      </p>

      {c && (
        <div className="surface mt-6 p-6">
          <h3 className="text-[17px] font-semibold text-strong">This week, same data, old rules against new</h3>
          <dl className="mt-4 grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
            {[
              { k: "Stayed on the list", v: fmt(c.stayed), note: `${c.entered.length} came in, ${c.left.length} went out` },
              { k: "Companies at fit 100", v: `${fmt(c.fit100_v0)} → ${fmt(c.fit100_v1)}`, note: "Fit now spreads instead of capping" },
              { k: "Being worked or resting", v: `${fmt(c.summary_v0.cooldown)} → ${fmt(c.summary_v1.cooldown)}`, note: "Measured from the first email, not the last" },
              { k: "Re-engage lane", v: `+${fmt(c.summary_v1.reengage_on_list ?? 0)}`, note: `${fmt(c.summary_v1.reengage_due ?? 0)} HubSpot deals are due for a new attempt` },
            ].map((x) => (
              <div key={x.k}>
                <dt className="text-[13px] text-muted-foreground">{x.k}</dt>
                <dd className="tabular mt-1 font-display text-[22px] font-semibold leading-none text-strong">{x.v}</dd>
                <dd className="mt-1 text-[13px] leading-snug text-muted-foreground">{x.note}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 grid gap-8 border-t border-border pt-5 md:grid-cols-2">
            <MoveList title="Came onto the list" rows={c.entered} kind="in" />
            <MoveList title="Went off the list" rows={c.left} kind="out" />
          </div>
        </div>
      )}

      {b && (
        <div className="surface mt-6 overflow-x-auto">
          <div className="px-6 pt-6">
            <h3 className="text-[17px] font-semibold text-strong">Backtest on the 12 wins of the last 12 months ({K(b.wins.reduce((n, w) => n + w.amount, 0))})</h3>
            <p className="mt-1 max-w-[80ch] text-[13px] leading-relaxed text-muted-foreground">
              Fit at the first contact. Job ads cannot be replayed, so each win shows its score with a relocatable-roles signal, the best case. Fit 40 is the
              bar to get on the list. With that signal, v0 lets in {b.summary.v0_jobs.eligible} of 12 ({K(b.summary.v0_jobs.eligible_eur)}); v1 lets in{" "}
              {b.summary.v1_jobs.eligible} of 12 ({K(b.summary.v1_jobs.eligible_eur)}).
            </p>
          </div>
          <table className="mt-4 w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-muted/60 text-[13px] text-muted-foreground">
                <th scope="col" className="px-6 py-2.5 font-semibold">Win</th>
                <th scope="col" className="w-24 px-3 py-2.5 text-right font-semibold">Value</th>
                <th scope="col" className="w-20 px-3 py-2.5 text-right font-semibold">v0 fit</th>
                <th scope="col" className="w-20 px-3 py-2.5 text-right font-semibold">v1 fit</th>
                <th scope="col" className="px-6 py-2.5 font-semibold">What v1 does differently</th>
              </tr>
            </thead>
            <tbody>
              {b.wins.map((w) => {
                const was = w.fit_v0_jobs >= 40;
                const now = w.fit_v1_jobs >= 40;
                return (
                  <tr key={w.name} className="border-t border-border align-top">
                    <th scope="row" className="px-6 py-3 font-medium text-strong">
                      {w.name}
                      <span className="block text-[13px] font-normal text-muted-foreground">{w.source}</span>
                    </th>
                    <td className="tabular px-3 py-3 text-right text-foreground/85">{EUR.format(w.amount)}</td>
                    <td className={cn("tabular px-3 py-3 text-right", was ? "text-strong" : "text-faint line-through decoration-faint/60")}>{w.fit_v0_jobs}</td>
                    <td className={cn("tabular px-3 py-3 text-right font-medium", now ? "text-strong" : "text-faint")}>
                      {w.fit_v1_jobs}
                      {!was && now && <span className="ml-1 text-[12px] font-semibold text-brand">in</span>}
                    </td>
                    <td className="px-6 py-3 text-[13px] leading-relaxed text-foreground/85">{v1Adds(w)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-border px-6 py-4 text-[13px] leading-relaxed text-muted-foreground">
            What did not change: on the 2026 deals, mean fit is {b.deals_2026_fit.v1.won?.mean} for won, {b.deals_2026_fit.v1.lost?.mean} for lost and{" "}
            {b.deals_2026_fit.v1.nurture?.mean} for nurture (v0: {b.deals_2026_fit.v0.won?.mean}, {b.deals_2026_fit.v0.lost?.mean},{" "}
            {b.deals_2026_fit.v0.nurture?.mean}). v1 finds more of the right companies; it does not yet tell a winner from a loser.
          </p>
        </div>
      )}
    </section>
  );
}

function MoveList({ title, rows, kind }: { title: string; rows: CompareMove[]; kind: "in" | "out" }) {
  const shown = rows.slice(0, 8);
  return (
    <div>
      <h4 className="text-[13px] font-semibold text-strong">
        {title} <span className="tabular font-normal text-faint">{rows.length}</span>
      </h4>
      <ul className="mt-2 space-y-2">
        {shown.map((r) => (
          <li key={r.key} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-2 text-[13px] leading-snug">
            <span className="tabular flex items-center gap-1 self-start text-faint">
              {kind === "in" ? (
                <>
                  <ArrowRight aria-hidden className="size-3" />
                  {r.rank_v1}
                </>
              ) : (
                r.rank_v0
              )}
            </span>
            <span>
              <span className="font-medium text-strong">{r.name}</span>
              <span className="block text-muted-foreground">
                {kind === "in"
                  ? `${r.status_v0 ? `was ${STATUS[r.status_v0] ?? r.status_v0}` : "new this week"}: ${r.reason_v1}`
                  : `now ${STATUS[r.status_v1 ?? ""] ?? r.status_v1}: ${r.reason_v1}`}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {rows.length > shown.length && <p className="mt-2 text-[13px] text-faint">+{rows.length - shown.length} more</p>}
    </div>
  );
}
