"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import {
  columnFilteringFeature,
  createColumnHelper,
  functionalUpdate,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type ColumnFiltersState,
  type SortingState,
} from "@tanstack/react-table";
import { Owner, SignalChip } from "@/components/ledger";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { num } from "@/lib/format";
import { PAGE, type Target, type TargetFilter, type TargetSortKey, type TargetState } from "@/lib/targets";
import { cn } from "@/lib/utils";

const STATE: Record<TargetState, [string, string]> = {
  ready: ["Ready", "text-forest-mid bg-forest-soft"],
  in_sequence: ["In Duo sequence", "text-blue bg-blue-soft"],
  pushed: ["Pushed", "text-blue bg-blue-soft"],
  attempt: ["Attempt running", "text-blue bg-blue-soft"],
  cooldown: ["Cooldown", "text-ink-3 bg-row"],
  no_signal: ["No fresh signal", "text-ink-3 bg-row"],
  out: ["Out", "text-red bg-red-soft"],
  backlog: ["Backlog", "text-ink-4"],
};

type Option = [string, string];
type FilterSpec = { kind: "text"; param: "q" | "city"; placeholder: string } | { kind: "select"; param: "source" | "owner" | "state"; options: Option[] };

const FILTERS: Partial<Record<TargetSortKey, FilterSpec>> = {
  name: { kind: "text", param: "q", placeholder: "Name or domain" },
  city: { kind: "text", param: "city", placeholder: "City" },
  source: {
    kind: "select",
    param: "source",
    options: [
      ["", "All"],
      ["any", "Any signal"],
      ["radar", "Radar"],
      ["duo", "Duo"],
      ["both", "Both"],
      ["none", "None"],
    ],
  },
  owner: {
    kind: "select",
    param: "owner",
    options: [
      ["", "All"],
      ["Paul", "Paul"],
      ["Mahshad", "Mahshad"],
      ["none", "Unassigned"],
    ],
  },
  state: { kind: "select", param: "state", options: [["", "All"], ...(Object.entries(STATE).map(([k, [label]]) => [k, label]) as Option[])] },
};

const features = tableFeatures({ rowSortingFeature, columnFilteringFeature });
const col = createColumnHelper<typeof features, Target>();
const dash = <span className="text-ink-4">–</span>;

const columns = col.columns([
  col.accessor("rank", { header: "#", enableSorting: false, cell: (c) => <span className="font-mono text-[11.5px] text-ink-4 tabular">{c.getValue()}</span> }),
  col.accessor("name", {
    header: "Company",
    cell: ({ row: { original: i } }) => (
      <Link href={`/companies/${encodeURIComponent(i.id)}`} className="group block min-w-0 max-w-[260px]">
        <span className="flex items-center gap-2">
          <span className="truncate font-display text-[13.5px] font-semibold group-hover:text-forest">{i.name}</span>
          {i.duoOnly ? <span className="shrink-0 rounded-[5px] bg-blue-soft px-1.5 py-px text-[10.5px] font-semibold text-blue">Duo only</span> : null}
        </span>
        <span className="block truncate font-mono text-[11px] text-ink-3">{i.domain ?? "No domain"}</span>
      </Link>
    ),
  }),
  col.accessor("city", { header: "City", cell: (c) => <span className="text-ink-2">{c.getValue() ?? dash}</span> }),
  col.accessor("employees", { header: "Staff", cell: (c) => (c.getValue() != null ? <span className="font-mono text-[12px] tabular">{num(c.getValue())}</span> : dash) }),
  col.accessor("source", {
    header: "Signals",
    cell: ({ row: { original: i } }) =>
      i.signals.length ? (
        <span className="flex max-w-[360px] flex-wrap gap-1">
          {i.signals.slice(0, 3).map((s, n) => (
            <SignalChip key={n} grp={s.source === "amplemarket" ? "intent" : s.grp} title={`${s.label} · ${s.age} days ago`}>
              {s.source === "amplemarket" ? <span className="font-semibold text-blue">Duo</span> : null}
              {s.source === "amplemarket" ? s.name.replace(/\s*\(Duo\)$/, "") : s.name}
            </SignalChip>
          ))}
          {i.signals.length > 3 ? <span className="self-center text-[11.5px] text-ink-4">+{i.signals.length - 3}</span> : null}
        </span>
      ) : (
        dash
      ),
  }),
  col.accessor("latest", { header: "Latest signal", cell: (c) => (c.getValue() ? <span className="font-mono text-[12px] text-ink-2 tabular">{c.getValue()}</span> : dash) }),
  col.accessor("score", { header: "Score", cell: (c) => (c.getValue() > 0 ? <span className="font-mono text-[13px] font-medium tabular">{c.getValue().toFixed(2)}</span> : dash) }),
  col.accessor("owner", { header: "Owner", cell: ({ row: { original: i } }) => (i.owner ? <Owner name={i.owner} suggested={i.suggested} /> : dash) }),
  col.accessor("state", {
    header: "Status",
    cell: (c) => {
      const [label, tone] = STATE[c.getValue()];
      return <span className={cn("inline-flex whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11px] font-semibold", tone)}>{label}</span>;
    },
  }),
]);

export type TableParams = Required<Pick<TargetFilter, "q" | "city" | "owner">> & { source: string; state: string; sort: TargetSortKey; desc: boolean; page: number };

function toQuery(p: TableParams) {
  const sp = new URLSearchParams();
  for (const k of ["q", "city", "source", "owner", "state"] as const) if (p[k]) sp.set(k, p[k]);
  if (p.sort !== "score" || !p.desc) {
    sp.set("sort", p.sort);
    sp.set("dir", p.desc ? "desc" : "asc");
  }
  if (p.page) sp.set("page", String(p.page + 1));
  return sp.toString();
}

function TextFilter({ value, placeholder, onChange }: { value: string; placeholder: string; onChange: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (draft === value) return;
    const id = setTimeout(() => onChange(draft), 300);
    return () => clearTimeout(id);
  }, [draft, value, onChange]);
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      placeholder={placeholder}
      aria-label={`Filter by ${placeholder.toLowerCase()}`}
      className="h-7 w-full min-w-[110px] rounded-[7px] border border-line bg-white px-2 text-[12.5px] font-normal outline-none placeholder:text-ink-4 focus:border-forest"
    />
  );
}

export function TargetTable({ rows, total, params }: { rows: Target[]; total: number; params: TableParams }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, start] = useTransition();
  const go = (change: Partial<TableParams>) => {
    const qs = toQuery({ ...params, page: 0, ...change });
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const sorting: SortingState = [{ id: params.sort, desc: params.desc }];
  const columnFilters: ColumnFiltersState = (
    [
      ["name", params.q],
      ["city", params.city],
      ["source", params.source],
      ["owner", params.owner],
      ["state", params.state],
    ] as const
  )
    .filter(([, v]) => v)
    .map(([id, value]) => ({ id, value }));

  const table = useTable({
    features,
    columns,
    data: rows,
    getRowId: (r) => r.id,
    state: { sorting, columnFilters },
    manualSorting: true,
    manualFiltering: true,
    onSortingChange: (u) => {
      const next = functionalUpdate(u, sorting)[0];
      go(next ? { sort: next.id as TargetSortKey, desc: next.desc } : { sort: "score", desc: true });
    },
    onColumnFiltersChange: (u) => {
      const f = Object.fromEntries(functionalUpdate(u, columnFilters).map((c) => [c.id, String(c.value ?? "")]));
      go({ q: f.name ?? "", city: f.city ?? "", source: f.source ?? "", owner: f.owner ?? "", state: f.state ?? "" });
    },
  });

  const pages = Math.max(1, Math.ceil(total / PAGE));
  const filtered = columnFilters.length > 0;

  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-ink-3" aria-live="polite">
          {num(total)} {total === 1 ? "company" : "companies"}
          {filtered ? " match" : ""}
          {pending ? <span className="ml-2 text-ink-4">Loading…</span> : null}
        </p>
        {filtered || params.sort !== "score" || !params.desc ? (
          <button type="button" onClick={() => go({ q: "", city: "", source: "", owner: "", state: "", sort: "score", desc: true })} className="press text-[12.5px] font-medium text-forest hover:text-forest-deep">
            Reset filters and sort
          </button>
        ) : null}
      </div>
      <div className={cn("-mx-1 transition-opacity duration-150", pending && "opacity-60")}>
        <Table className="min-w-[1080px] text-[13px]">
          <TableHeader>
            {table.getHeaderGroups().map((hg) => (
              <TableRow key={hg.id} className="border-line hover:bg-transparent">
                {hg.headers.map((h) => {
                  const sorted = h.column.getIsSorted();
                  const Icon = sorted === "asc" ? ArrowUp : sorted === "desc" ? ArrowDown : ChevronsUpDown;
                  return (
                    <TableHead key={h.id} aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : undefined} className={cn("h-9 font-display text-[12px] font-medium text-ink-3", ["score", "employees"].includes(h.column.id) && "text-right")}>
                      {h.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={() => h.column.toggleSorting(sorted ? sorted === "asc" : h.column.id !== "name" && h.column.id !== "city")}
                          className={cn("press -mx-1.5 inline-flex items-center gap-1 rounded-[6px] px-1.5 py-1 hover:bg-row hover:text-ink", sorted && "text-ink")}
                        >
                          <table.FlexRender header={h} />
                          <Icon aria-hidden className={cn("size-3.5", !sorted && "opacity-40")} />
                        </button>
                      ) : (
                        <table.FlexRender header={h} />
                      )}
                    </TableHead>
                  );
                })}
              </TableRow>
            ))}
            <TableRow className="border-line hover:bg-transparent">
              {table.getAllLeafColumns().map((c) => {
                const spec = FILTERS[c.id as TargetSortKey];
                const value = String(c.getFilterValue() ?? "");
                return (
                  <TableHead key={c.id} className="h-auto pb-2.5 pt-0">
                    {spec?.kind === "text" ? (
                      <TextFilter key={value} value={value} placeholder={spec.placeholder} onChange={(v) => c.setFilterValue(v || undefined)} />
                    ) : spec?.kind === "select" ? (
                      <select
                        value={value}
                        onChange={(e) => c.setFilterValue(e.target.value || undefined)}
                        aria-label={`Filter by ${c.id}`}
                        className={cn("h-7 w-full min-w-[96px] rounded-[7px] border border-line bg-white px-1.5 text-[12.5px] font-normal outline-none focus:border-forest", value ? "text-ink" : "text-ink-3")}
                      >
                        {spec.options.map(([v, label]) => (
                          <option key={v} value={v}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </TableHead>
                );
              })}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} className="border-row align-top hover:bg-row/70">
                  {row.getAllCells().map((cell) => (
                    <TableCell key={cell.id} className={cn("py-2.5 whitespace-normal", ["score", "employees"].includes(cell.column.id) && "text-right")}>
                      <table.FlexRender cell={cell} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={columns.length} className="py-10 text-center text-ink-3">
                  No companies match these filters.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 text-[12.5px] text-ink-3">
        <span>
          Page {num(params.page + 1)} of {num(pages)}
        </span>
        <span className="flex gap-2">
          <button type="button" disabled={params.page === 0 || pending} onClick={() => go({ page: params.page - 1 })} className="press rounded-[8px] border border-line bg-white px-3 py-1.5 font-medium text-ink-2 hover:bg-row disabled:opacity-40">
            Previous
          </button>
          <button type="button" disabled={params.page >= pages - 1 || pending} onClick={() => go({ page: params.page + 1 })} className="press rounded-[8px] border border-line bg-white px-3 py-1.5 font-medium text-ink-2 hover:bg-row disabled:opacity-40">
            Next
          </button>
        </span>
      </div>
    </section>
  );
}
