"use client";

import Link from "next/link";
import { useState } from "react";
import { Search } from "lucide-react";
import { StatusPill, type RowStatus } from "@/components/ledger";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

export type CompanyItem = { id: string; name: string; domain: string | null; city: string | null; employees: number | null; origins: string[]; status: RowStatus; priority: number | null; fit: number | null };

const STATUSES: [RowStatus | "all", string][] = [
  ["all", "All"],
  ["list", "On list"],
  ["reengage", "Re-engage"],
  ["attempt", "Attempt"],
  ["cooldown", "Cooldown"],
  ["wait", "No signal"],
  ["out", "Out"],
  ["none", "Not in run"],
];
const PAGE = 50;
const ORIGIN: Record<string, string> = { ind: "IND", job_search: "Jobs", hubspot: "HubSpot", s06: "NFIA", icp_sheet: "ICP", manual: "Manual" };
const NA = <span className="text-ink-4">n/a</span>;

export function CompanyTable({ items }: { items: CompanyItem[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<RowStatus | "all">("all");
  const [page, setPage] = useState(0);
  const filtered = items.filter((i) => (status === "all" || i.status === status) && (!q || `${i.name} ${i.domain ?? ""} ${i.city ?? ""}`.toLowerCase().includes(q.toLowerCase())));
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const shown = filtered.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-2 text-[17px] font-semibold">All companies</h2>
        <div role="group" aria-label="Status" className="inline-flex flex-wrap gap-0.5 rounded-[9px] bg-row p-[3px]">
          {STATUSES.map(([k, label]) => (
            <button
              key={k}
              type="button"
              aria-pressed={status === k}
              onClick={() => {
                setStatus(k);
                setPage(0);
              }}
              className={cn("press rounded-[7px] px-2.5 py-1 font-display text-[12.5px] font-medium", status === k ? "bg-white text-ink shadow-[0_1px_2px_rgb(38_45_64/.08)]" : "text-ink-3 hover:text-ink")}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="ml-auto flex h-9 min-w-[200px] items-center gap-2 rounded-[10px] border border-line bg-white px-3 text-[13px] focus-within:border-forest">
          <Search aria-hidden className="size-4 text-ink-4" />
          <span className="sr-only">Search companies</span>
          <input
            id="company-search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(0);
            }}
            placeholder="Company, domain or city"
            className="w-full bg-transparent outline-none placeholder:text-ink-4"
          />
        </label>
      </div>
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[760px] border-collapse text-[13px]">
          <thead>
            <tr className="text-left font-display text-[12px] text-ink-3">
              {["Company", "City", "Staff", "Found via", "Fit", "Priority", "Status"].map((h) => (
                <th key={h} className="border-b border-line px-2 pb-2.5 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((i) => (
              <tr key={i.id} className="border-b border-row last:border-0 hover:bg-row/70">
                <td className="max-w-[260px] px-2 py-2">
                  <Link href={`/companies/${encodeURIComponent(i.id)}`} className="block min-w-0">
                    <span className="block truncate font-display text-[13.5px] font-semibold hover:text-forest">{i.name}</span>
                    <span className="block truncate font-mono text-[11px] text-ink-3">{i.domain ?? "No domain"}</span>
                  </Link>
                </td>
                <td className="px-2 py-2 text-ink-2">{i.city ?? <span className="text-ink-4">Unknown</span>}</td>
                <td className="px-2 py-2 font-mono text-[12px] tabular">{i.employees != null ? num(i.employees) : NA}</td>
                <td className="px-2 py-2 text-[12px] text-ink-3">{i.origins.map((o) => ORIGIN[o] ?? o).join(", ")}</td>
                <td className="px-2 py-2 font-mono text-[12px] tabular">{i.fit ?? NA}</td>
                <td className="px-2 py-2 font-mono text-[12px] tabular">{i.priority != null ? i.priority.toFixed(2) : NA}</td>
                <td className="px-2 py-2">
                  <StatusPill status={i.status} />
                </td>
              </tr>
            ))}
            {!shown.length ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-ink-3">
                  No companies match.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-ink-3">
        <span>
          {num(filtered.length)} companies, page {page + 1} of {pages}
        </span>
        <span className="flex gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="press rounded-[8px] border border-line bg-white px-3 py-1.5 font-medium text-ink-2 disabled:opacity-40">
            Previous
          </button>
          <button type="button" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="press rounded-[8px] border border-line bg-white px-3 py-1.5 font-medium text-ink-2 disabled:opacity-40">
            Next
          </button>
        </span>
      </div>
    </section>
  );
}
