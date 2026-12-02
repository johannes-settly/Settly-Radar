"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { ArrowSquareOut, MagnifyingGlass, X } from "@phosphor-icons/react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { fmt } from "@/lib/format";
import { FLAG_LABEL, FORM_LABEL, HUBSPOT_RECORD_URL, SAM_EXCLUDES, STAGE_LABEL, type CompaniesPayload, type Company, type FlagKey } from "@/lib/tam";

const PAGE = 50;

type FilterKey = "all" | "sam" | "nosam" | "hubspot" | "nohubspot" | "new" | "duo" | "duo_nodomain" | "duo_matched" | "duo_web" | FlagKey | "group";
type Indexed = Company & { hay: string };
type State = { status: "loading" } | { status: "missing" } | { status: "error" } | { status: "ready"; date: string; hubspot: boolean; duoDate: string; rows: Indexed[] };

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All" },
  { key: "sam", label: "In SAM v0" },
  { key: "nosam", label: "Outside SAM v0" },
  { key: "hubspot", label: "In HubSpot" },
  { key: "nohubspot", label: "Not in HubSpot" },
  { key: "new", label: "In SAM v0, not in HubSpot" },
  { key: "duo", label: "In Duo base list" },
  { key: "duo_matched", label: "Duo: matched by name" },
  { key: "duo_web", label: "Duo: found by web search" },
  { key: "duo_nodomain", label: "Duo: no domain found" },
  { key: "foreign", label: FLAG_LABEL.foreign },
  { key: "staffing", label: FLAG_LABEL.staffing },
  { key: "education", label: FLAG_LABEL.education },
  { key: "public", label: FLAG_LABEL.public },
  { key: "holding", label: FLAG_LABEL.holding },
  { key: "group", label: "Shares a name" },
];

const HUBSPOT_FILTERS: FilterKey[] = ["hubspot", "nohubspot", "new"];
const DUO_FILTERS: FilterKey[] = ["duo", "duo_matched", "duo_web", "duo_nodomain"];

const DUO_STATUS: Record<NonNullable<Company["duo"]>["status"], string> = {
  in: "In the list",
  no_domain: "Left out: no domain found",
  customer_or_deal: "Left out: customer or open deal",
  duplicate_domain: "Left out: same domain as another entry",
  over_limit: "Left out: over the 5,000 limit",
};

const matches = (r: Company, f: FilterKey) => {
  if (f === "all") return true;
  if (f === "sam") return r.sam;
  if (f === "nosam") return !r.sam;
  if (f === "hubspot") return Boolean(r.hubspot);
  if (f === "nohubspot") return !r.hubspot;
  if (f === "new") return r.sam && !r.hubspot;
  if (f === "duo") return r.duo?.status === "in";
  if (f === "duo_matched") return r.duo?.status === "in" && r.duo.source === "amplemarket";
  if (f === "duo_web") return r.duo?.status === "in" && r.duo.source === "web";
  if (f === "duo_nodomain") return r.duo?.status === "no_domain";
  return f === "group" ? r.groupSize > 1 : r.flags.includes(f);
};

function formatDate(iso: string) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function CompanyTable() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [page, setPage] = useState(0);
  const deferred = useDeferredValue(query);

  useEffect(() => {
    let live = true;
    fetch("/api/companies")
      .then(async (res) => {
        if (!live) return;
        if (res.status === 404) return setState({ status: "missing" });
        if (!res.ok) return setState({ status: "error" });
        const data: CompaniesPayload = await res.json();
        if (!live) return;
        setState({
          status: "ready",
          date: data.registerDate,
          hubspot: data.hubspotLoaded,
          duoDate: data.duoDate,
          rows: data.rows.map((r) => ({ ...r, hay: `${r.name} ${r.alt} ${r.kvk} ${r.duo?.domain ?? ""}`.toLowerCase() })),
        });
      })
      .catch(() => live && setState({ status: "error" }));
    return () => {
      live = false;
    };
  }, []);

  const all = state.status === "ready" ? state.rows : null;

  const counts = useMemo(() => {
    const c = Object.fromEntries(FILTERS.map((f) => [f.key, 0])) as Record<FilterKey, number>;
    for (const r of all ?? []) for (const f of FILTERS) if (matches(r, f.key)) c[f.key]++;
    return c;
  }, [all]);

  const samCompanies = useMemo(() => new Set((all ?? []).filter((r) => r.sam).map((r) => r.group)).size, [all]);

  const found = useMemo(() => {
    if (!all) return [];
    const terms = deferred.toLowerCase().split(/\s+/).filter(Boolean);
    return all.filter((r) => matches(r, filter) && terms.every((t) => r.hay.includes(t)));
  }, [all, deferred, filter]);

  if (state.status === "missing" || state.status === "error") {
    return (
      <div className="surface px-6 py-10">
        <h3 className="text-xl font-semibold">{state.status === "missing" ? "The list has not been built on this machine" : "The list could not be loaded"}</h3>
        <p className="mt-2 max-w-[62ch] leading-relaxed text-muted-foreground">
          {state.status === "missing"
            ? "The company list is a local file and is not in the repository. Build it from the IND register snapshot, then reload this page:"
            : "The dashboard could not read data/tam/tam_v0.csv. Check that the file is a valid CSV, or rebuild it:"}
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-relaxed">
          python3 data/pipeline/02_build_tam.py data/raw/ind-arbeid-2026-11-26.csv data/tam/tam_v0.csv 2026-11-03
        </pre>
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const current = Math.min(page, pages - 1);
  const visible = found.slice(current * PAGE, current * PAGE + PAGE);
  const pending = deferred !== query;
  const hubspotOn = state.status === "ready" && state.hubspot;
  const duoOn = state.status === "ready" && Boolean(state.duoDate);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <p className="max-w-[62ch] leading-relaxed text-muted-foreground">
          {state.status === "ready" ? (
            <>
              <span className="tabular font-semibold text-strong">{fmt(state.rows.length)} companies</span> from the IND register of recognised
              sponsors, as published on {formatDate(state.date)}. <span className="tabular font-semibold text-strong">{fmt(counts.sam)}</span> are in SAM
              v0, which is <span className="tabular font-semibold text-strong">{fmt(samCompanies)}</span> companies once entries that share a name count as
              one.{" "}
              {state.hubspot ? (
                <>
                  <span className="tabular font-semibold text-strong">{fmt(counts.hubspot)}</span> of them match a company in HubSpot by name, which leaves{" "}
                  <span className="tabular font-semibold text-strong">{fmt(counts.new)}</span> in SAM v0 that HubSpot does not know yet.
                </>
              ) : (
                "The HubSpot comparison has not been run on this machine."
              )}
            </>
          ) : (
            "Loading the company list."
          )}
        </p>

        <label className="relative block w-full sm:w-80">
          <span className="sr-only">Search by company name, KvK number or domain</span>
          <MagnifyingGlass aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Company name, KvK number or domain"
            autoComplete="off"
            spellCheck={false}
            className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-9 text-[15px] caret-brand outline-none transition-[border-color,box-shadow] duration-150 ease-out placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                setPage(0);
              }}
              className="absolute right-1.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-md text-muted-foreground transition-colors duration-150 hover:bg-muted hover:text-strong"
            >
              <X className="size-3.5" weight="bold" />
            </button>
          )}
        </label>
      </div>

      <div className="mt-5 flex flex-wrap gap-1.5" role="group" aria-label="Filter companies">
        {FILTERS.filter((f) => (hubspotOn || !HUBSPOT_FILTERS.includes(f.key)) && (duoOn || !DUO_FILTERS.includes(f.key))).map((f) => {
          const on = filter === f.key;
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setFilter(f.key);
                setPage(0);
              }}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97]",
                on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-strong",
              )}
            >
              {f.label}
              {all && <span className={cn("tabular ml-1.5 font-normal", on ? "text-primary-foreground/70" : "text-faint")}>{fmt(counts[f.key])}</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 max-w-[90ch] text-[13px] leading-relaxed text-muted-foreground">
        SAM v0 leaves out foreign legal forms, education and staffing. Tested on the 72 companies with a deal in 2026, these three remove none of them. HubSpot
        matches and the name filters are based on the company name only. Treat them as a hint, not a classification: about 25 to 30 single-word matches
        are wrong, so a few companies are missing from the not in HubSpot list.
        {duoOn && (
          <>
            {" "}
            The Duo base list ({state.status === "ready" ? formatDate(state.duoDate) : ""}) is the list Duo’s own agents watch: one entry per company, with a domain
            from HubSpot, an exact name match in Amplemarket, or a web search checked against Amplemarket. Check the matched-by-name and web-search ones: a
            generic name can match the wrong company.
          </>
        )}
      </p>

      <div className="surface mt-5 overflow-x-auto">
        <table className={cn("w-full border-collapse text-left text-sm", duoOn ? "min-w-[1400px]" : "min-w-[1120px]")}>
          <thead>
            <tr className="bg-muted/60 text-[13px] text-muted-foreground">
              <th scope="col" className="px-5 py-3 font-semibold">Company</th>
              <th scope="col" className="w-32 px-5 py-3 font-semibold">KvK number</th>
              <th scope="col" className="w-32 px-5 py-3 font-semibold">Legal form</th>
              <th scope="col" className="w-36 px-5 py-3 font-semibold">SAM v0</th>
              <th scope="col" className="w-52 px-5 py-3 font-semibold">In HubSpot</th>
              {duoOn && <th scope="col" className="w-72 px-5 py-3 font-semibold">Duo base list</th>}
              <th scope="col" className="w-48 px-5 py-3 font-semibold">Shares a name with</th>
              <th scope="col" className="w-56 px-5 py-3 font-semibold">Name hints</th>
            </tr>
          </thead>
          <tbody className={cn("transition-opacity duration-150", pending && "opacity-60")}>
            {state.status === "loading" &&
              Array.from({ length: 12 }, (_, i) => (
                <tr key={i} className="border-t border-border">
                  <td className="px-5 py-3.5" colSpan={duoOn ? 8 : 7}>
                    <div className="h-4 animate-pulse rounded bg-muted" style={{ width: `${32 + ((i * 37) % 40)}%` }} />
                  </td>
                </tr>
              ))}

            {visible.map((r) => (
              <tr key={r.kvk || r.name} className="border-t border-border align-top hover:bg-muted/40">
                <th scope="row" className="px-5 py-3 font-medium text-strong">
                  {r.name}
                  {r.alt && <span className="block text-[13px] font-normal text-muted-foreground">Also registered as {r.alt}</span>}
                </th>
                <td className="tabular px-5 py-3 font-mono text-[13px] text-foreground/80">{r.kvk || <span className="font-sans text-faint">None</span>}</td>
                <td className="px-5 py-3 text-foreground/80">{FORM_LABEL[r.form] ?? r.form ?? ""}{!r.form && <span className="text-faint">Not stated</span>}</td>
                <td className="px-5 py-3">
                  {r.sam ? (
                    <span className="font-medium text-strong">In</span>
                  ) : (
                    <>
                      <span className="text-muted-foreground">Out</span>
                      <span className="block text-[13px] text-muted-foreground">
                        {r.flags
                          .filter((f) => SAM_EXCLUDES.includes(f))
                          .map((f) => FLAG_LABEL[f])
                          .join(", ")}
                      </span>
                    </>
                  )}
                </td>
                <td className="px-5 py-3 text-foreground/80">
                  {r.hubspot ? (
                    <>
                      <a
                        href={HUBSPOT_RECORD_URL + r.hubspot.id}
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                          "underline decoration-foreground/25 underline-offset-[3px] transition-colors duration-150 hover:decoration-foreground",
                          r.hubspot.stage === "customer" && "font-semibold text-strong",
                        )}
                      >
                        {STAGE_LABEL[r.hubspot.stage] ?? r.hubspot.stage}
                      </a>
                      {r.hubspot.match !== "exact" && (
                        <span className="block text-[13px] text-muted-foreground">
                          {r.hubspot.match === "domain" ? "Web domain only" : "Probable match"}: {r.hubspot.name || "unnamed record"}
                        </span>
                      )}
                    </>
                  ) : hubspotOn ? (
                    <span className="text-faint">Not found</span>
                  ) : null}
                </td>
                {duoOn && (
                  <td className="px-5 py-3 text-foreground/80">
                    <DuoCell r={r} />
                  </td>
                )}
                <td className="px-5 py-3 text-foreground/80">
                  {r.groupSize > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(r.group);
                        setFilter("all");
                        setPage(0);
                      }}
                      className="rounded text-left underline decoration-foreground/25 underline-offset-[3px] transition-colors duration-150 hover:decoration-foreground"
                    >
                      <span className="tabular">{r.groupSize - 1}</span> other{r.groupSize > 2 ? "s" : ""} <span className="text-muted-foreground">({r.group})</span>
                    </button>
                  ) : null}
                </td>
                <td className="px-5 py-3">
                  {r.flags.length ? (
                    <span className="flex flex-wrap gap-1">
                      {r.flags.map((f) => (
                        <span key={f} className="rounded-md bg-muted px-1.5 py-0.5 text-[12px] font-medium text-muted-foreground">
                          {FLAG_LABEL[f]}
                        </span>
                      ))}
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}

            {state.status === "ready" && found.length === 0 && (
              <tr className="border-t border-border">
                <td colSpan={duoOn ? 8 : 7} className="px-5 py-12 text-center">
                  <p className="font-display text-lg font-semibold text-strong">
                    No company matches “{deferred}”{filter !== "all" && ` in ${FILTERS.find((f) => f.key === filter)?.label}`}
                  </p>
                  <p className="mx-auto mt-1 max-w-[52ch] text-muted-foreground">
                    The list holds recognised sponsors only. A company that hires only EU movers or interns will not be here yet.
                  </p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => {
                      setQuery("");
                      setFilter("all");
                      setPage(0);
                    }}
                  >
                    Show all companies
                  </Button>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {state.status === "ready" && found.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <p className="tabular" aria-live="polite">
            {fmt(current * PAGE + 1)} to {fmt(current * PAGE + visible.length)} of {fmt(found.length)}
            {found.length !== state.rows.length && " matching"}
          </p>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="lg" disabled={current === 0} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            <span className="tabular px-1">
              Page {fmt(current + 1)} of {fmt(pages)}
            </span>
            <Button variant="outline" size="lg" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

const bare = (name: string) =>
  name
    .toLowerCase()
    .replace(/\b(b\.?\s?v\.?|n\.?\s?v\.?)\s*$/, "")
    .replace(/[^a-z0-9]+/g, "");

function DuoCell({ r }: { r: Company }) {
  const d = r.duo;
  if (!d) return r.sam ? <span className="text-faint">Same company as another entry</span> : null;
  if (d.status !== "in") {
    return (
      <>
        <span className="text-muted-foreground">{DUO_STATUS[d.status]}</span>
        {d.domain && <span className="block text-[13px] text-faint">{d.domain}</span>}
      </>
    );
  }
  const renamed = d.source === "amplemarket" && d.matchedAs && bare(d.matchedAs) !== bare(r.name);
  return (
    <>
      <span className="flex items-center gap-2">
        <a
          href={`https://${d.domain}`}
          target="_blank"
          rel="noreferrer"
          className="font-medium text-strong underline decoration-foreground/25 underline-offset-[3px] transition-colors duration-150 hover:decoration-foreground"
        >
          {d.domain}
        </a>
        {d.linkedin && (
          <a href={d.linkedin} target="_blank" rel="noreferrer" aria-label={`${r.name} on LinkedIn`} className="text-muted-foreground transition-colors duration-150 hover:text-strong">
            <ArrowSquareOut aria-hidden className="size-3.5" />
          </a>
        )}
      </span>
      <span className="block text-[13px] text-muted-foreground">
        {[d.size.replace(" employees", " staff"), d.industry].filter(Boolean).join(" · ") || "No size or industry"}
      </span>
      <span className="block text-[13px] text-faint">
        {d.source === "hubspot"
          ? "Domain from HubSpot"
          : d.source === "web"
            ? `Found by web search, known in Amplemarket as “${d.matchedAs}”`
            : renamed
              ? `Matched as “${d.matchedAs}” in Amplemarket`
              : "Matched by name in Amplemarket"}
        {d.list && (d.list === "foreign" ? " · foreign-HQ list" : ` · list ${d.list}`)}
      </span>
    </>
  );
}
