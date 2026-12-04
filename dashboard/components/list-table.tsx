"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight, ExternalLink, Search } from "lucide-react";
import { Owner, SignalChip, StatusPill, btn } from "@/components/ledger";
import { date, num } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ListItem } from "@/lib/view";

type Lane = "all" | "new" | "reengage";

export function ListTable({ items }: { items: ListItem[] }) {
  const [owner, setOwner] = useState("all");
  const [lane, setLane] = useState<Lane>("all");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(items[0]?.id ?? null);

  const owners = useMemo(() => ["all", ...new Set(items.map((i) => i.owner ?? "Unassigned"))], [items]);
  const shown = items.filter(
    (i) =>
      (owner === "all" || (i.owner ?? "Unassigned") === owner) &&
      (lane === "all" || i.lane === lane) &&
      (!q || `${i.name} ${i.domain ?? ""} ${i.city ?? ""}`.toLowerCase().includes(q.toLowerCase())),
  );
  const sel = items.find((i) => i.id === selected) ?? null;

  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <section className="card min-w-0 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Segmented label="Owner" value={owner} onChange={setOwner} options={owners.map((o) => [o, o === "all" ? "Everyone" : o])} />
          <Segmented
            label="Lane"
            value={lane}
            onChange={(v) => setLane(v as Lane)}
            options={[
              ["all", "All"],
              ["new", "New"],
              ["reengage", "Re-engage"],
            ]}
          />
          <label className="ml-auto flex h-9 min-w-[200px] items-center gap-2 rounded-[10px] border border-line bg-white px-3 text-[13px] focus-within:border-forest">
            <Search aria-hidden className="size-4 text-ink-4" />
            <span className="sr-only">Search the list</span>
            <input id="list-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company, domain or city" className="w-full bg-transparent outline-none placeholder:text-ink-4" />
          </label>
        </div>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-[13px]">
            <thead>
              <tr className="text-left font-display text-[12px] text-ink-3">
                {["#", "Company", "Fit", "Timing", "Priority", "Why now", "Owner", "Pushed"].map((h) => (
                  <th key={h} className="border-b border-line px-2 pb-2.5 font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((i) => (
                <tr
                  key={i.id}
                  onClick={() => setSelected(i.id)}
                  aria-selected={i.id === selected}
                  className={cn("cursor-pointer border-b border-row transition-colors duration-100 last:border-0", i.id === selected ? "bg-forest-soft/60" : "hover:bg-row/70")}
                >
                  <td className="px-2 py-2.5 font-mono text-[12px] text-ink-3">{i.rank}</td>
                  <td className="max-w-[220px] px-2 py-2.5">
                    <button type="button" onClick={() => setSelected(i.id)} className="block w-full min-w-0 text-left">
                      <span className="block truncate font-display text-[13.5px] font-semibold">{i.name}</span>
                      <span className="block truncate font-mono text-[11px] text-ink-3">{i.domain}</span>
                    </button>
                  </td>
                  <td className="px-2 py-2.5 font-mono text-[12px] tabular">{i.fit}</td>
                  <td className="px-2 py-2.5 font-mono text-[12px] tabular">{i.timing.toFixed(2)}</td>
                  <td className="px-2 py-2.5 font-mono text-[12px] tabular">{i.priority.toFixed(2)}</td>
                  <td className="max-w-[260px] px-2 py-2.5">
                    {i.signals[0] ? (
                      <span className="flex min-w-0 items-center gap-2">
                        <SignalChip grp={i.signals[0].grp}>{i.signals[0].code ?? i.signals[0].type}</SignalChip>
                        <span className="truncate text-ink-2" title={i.signals[0].label}>
                          {i.signals[0].label}
                        </span>
                      </span>
                    ) : (
                      <span className="text-ink-4">No signal</span>
                    )}
                  </td>
                  <td className="px-2 py-2.5">
                    <Owner name={i.owner} suggested={i.suggested} />
                  </td>
                  <td className="px-2 py-2.5 font-mono text-[12px] text-ink-3">{i.pushedAt ? date(i.pushedAt, false) : "Not yet"}</td>
                </tr>
              ))}
              {!shown.length ? (
                <tr>
                  <td colSpan={8} className="px-2 py-10 text-center text-ink-3">
                    No companies match these filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[12px] text-ink-3">
          Showing {num(shown.length)} of {num(items.length)}. Owners marked suggested are split round-robin; set the owner in HubSpot to make it stick.
        </p>
      </section>

      <aside className="card min-w-0 p-5 xl:sticky xl:top-6" aria-live="polite">
        {sel ? (
          <div className="grid gap-4">
            <div>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-[19px] font-semibold leading-tight">{sel.name}</h2>
                <StatusPill status={sel.status} />
              </div>
              <p className="mt-1 text-[12.5px] text-ink-3">
                {[sel.city, sel.industry, sel.employees ? `${num(sel.employees)} staff` : null].filter(Boolean).join(", ") || "No location or size yet"}
              </p>
            </div>
            <dl className="grid grid-cols-3 divide-x divide-line rounded-xl border border-line">
              {(
                [
                  ["Fit", String(sel.fit)],
                  ["Timing", sel.timing.toFixed(2)],
                  ["Priority", sel.priority.toFixed(2)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="px-3 py-2">
                  <dt className="text-[11.5px] text-ink-3">{k}</dt>
                  <dd className="font-mono text-[19px] tracking-[-0.03em] tabular">{v}</dd>
                </div>
              ))}
            </dl>
            <div>
              <h3 className="mb-2 text-[12.5px] font-medium !text-ink-3">Fit points</h3>
              <ul className="grid gap-1.5 text-[12.5px]">
                {sel.fitParts.map((f) => (
                  <li key={f.label} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{f.label}</span>
                    <span className="font-mono text-ink-3">+{f.points}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-[12.5px] font-medium !text-ink-3">Signals</h3>
              <ul className="grid gap-3">
                {sel.signals.map((s) => (
                  <li key={s.label} className="grid gap-1">
                    <span className="flex items-center gap-2">
                      <SignalChip grp={s.grp}>{s.type}</SignalChip>
                      <span className="font-mono text-[11px] text-ink-3">weight {s.weight.toFixed(2)}</span>
                    </span>
                    <span className="text-[12.5px] leading-snug text-ink-2">{s.label}</span>
                    <span className="flex gap-3 text-[11.5px] text-ink-3">
                      {s.age} days old
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-forest hover:underline">
                          Source <ExternalLink aria-hidden className="size-3" />
                        </a>
                      ) : null}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
              <Owner name={sel.owner} suggested={sel.suggested} />
              <Link href={`/companies/${encodeURIComponent(sel.id)}`} className={btn.secondary}>
                Company page <ArrowUpRight aria-hidden className="size-4" />
              </Link>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-ink-3">Pick a company to see why it is on the list.</p>
        )}
      </aside>
    </div>
  );
}

function Segmented({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-[9px] bg-row p-[3px]">
      {options.map(([k, text]) => (
        <button
          key={k}
          type="button"
          aria-pressed={value === k}
          onClick={() => onChange(k)}
          className={cn("press rounded-[7px] px-2.5 py-1 font-display text-[12.5px] font-medium", value === k ? "bg-white text-ink shadow-[0_1px_2px_rgb(38_45_64/.08)]" : "text-ink-3 hover:text-ink")}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
