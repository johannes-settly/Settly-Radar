"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowsClockwise, CheckCircle, PaperPlaneTilt, WarningCircle } from "@phosphor-icons/react";
import { cn } from "cn";

type Preview = {
  listName: string;
  weekOf: string;
  companies: { key: string; name: string; rank: number; whyNow: string; people: { name: string; title: string }[] }[];
  skipped: number;
  perCompany: number;
  leads: number;
  ready: boolean;
  missing: string[];
};

type Push =
  | { status: "idle" }
  | { status: "previewing" }
  | { status: "preview"; owner: string; all: Preview }
  | { status: "sending"; listName: string }
  | { status: "processing"; id: string; listName: string; leads: number; companies: number }
  | { status: "done"; id: string; listName: string; leads: number; more: boolean; companies: number }
  | { status: "error"; message: string };

type Ind =
  | { status: "idle" }
  | { status: "checking" }
  | { status: "done"; register_updated: string; new: number; new_version: boolean; rebuilt: boolean }
  | { status: "error"; message: string };

const TEST_SIZE = 3;

const btn =
  "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/25 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
const primary = cn(btn, "border-primary bg-primary text-primary-foreground hover:bg-primary/85");
const secondary = cn(btn, "border-border bg-card text-strong hover:border-foreground/25");

function day(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

async function post<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status}).`);
  return json as T;
}

export function PushPanel({ owner, onChanged }: { owner: string; onChanged: () => void }) {
  const [push, setPush] = useState<Push>({ status: "idle" });
  const [ind, setInd] = useState<Ind>({ status: "idle" });
  const [showAll, setShowAll] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  async function preview() {
    setPush({ status: "previewing" });
    try {
      const all = await post<Preview>("/api/radar/push", { owner, dryRun: true });
      setShowAll(false);
      setPush({ status: "preview", owner, all });
    } catch (e) {
      setPush({ status: "error", message: (e as Error).message });
    }
  }

  function poll(id: string, listName: string, companies: number, tries = 0) {
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/radar/push?id=${encodeURIComponent(id)}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error);
        if (json.status === "completed") return setPush({ status: "done", id, listName, leads: json.leads, more: json.more, companies });
        if (json.status === "canceled") throw new Error("Amplemarket canceled the list.");
        setPush({ status: "processing", id, listName, leads: json.leads, companies });
        if (tries < 60) poll(id, listName, companies, tries + 1);
      } catch (e) {
        setPush({ status: "error", message: (e as Error).message });
      }
    }, 4000);
  }

  async function send(limit?: number) {
    setPush({ status: "sending", listName: limit ? `a test list of ${limit} companies` : "the list" });
    try {
      const res = await post<Preview & { id: string; sent: number }>("/api/radar/push", { owner, limit });
      onChanged();
      setPush({ status: "processing", id: res.id, listName: res.listName, leads: 0, companies: res.sent });
      poll(res.id, res.listName, res.sent);
    } catch (e) {
      setPush({ status: "error", message: (e as Error).message });
    }
  }

  async function checkInd() {
    setInd({ status: "checking" });
    try {
      const res = await post<{ register_updated: string; new: number; new_version: boolean; rebuilt: boolean }>("/api/ind/check");
      setInd({ status: "done", ...res });
      if (res.rebuilt) onChanged();
    } catch (e) {
      setInd({ status: "error", message: (e as Error).message });
    }
  }

  const busy = push.status === "previewing" || push.status === "sending" || push.status === "processing";
  const scope = owner === "all" ? "everyone’s companies" : `${owner}’s companies`;

  return (
    <section aria-labelledby="push-title" className="surface mt-6 px-5 py-5 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-[62ch]">
          <h3 id="push-title" className="font-display text-lg font-semibold text-strong">
            Send this week’s list to Amplemarket
          </h3>
          <p className="mt-1 text-[14px] leading-relaxed text-muted-foreground">
            Finds the best HR, recruitment or Global Mobility contacts in the Netherlands for {scope} on “This week”, then creates a private lead list for you.
            The why-now reason goes with every lead, and companies sent in the last 90 days are skipped.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondary} onClick={checkInd} disabled={ind.status === "checking"}>
            <ArrowsClockwise aria-hidden className={cn("size-4", ind.status === "checking" && "animate-spin")} />
            {ind.status === "checking" ? "Checking IND…" : "Check IND"}
          </button>
          <button type="button" className={primary} onClick={preview} disabled={busy}>
            <PaperPlaneTilt aria-hidden className="size-4" />
            {push.status === "previewing" ? "Finding people…" : "Preview push"}
          </button>
        </div>
      </div>

      <div aria-live="polite">
        {ind.status === "done" && (
          <p className="mt-4 flex items-start gap-2 text-[14px] text-foreground/85">
            <CheckCircle aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              IND register published {day(ind.register_updated)}.{" "}
              {ind.new_version
                ? `${ind.new} new sponsor${ind.new === 1 ? "" : "s"} since the last version${ind.rebuilt ? "; the list was rebuilt with them." : "."}`
                : "No new version since the last check. The IND updates the register about once a month."}
            </span>
          </p>
        )}
        {ind.status === "error" && <Problem message={ind.message} />}

        {push.status === "preview" && push.owner === owner && (
          <div className="mt-5 border-t border-border pt-5">
            {!push.all.ready && (
              <p className="mb-4 rounded-lg bg-warn-soft px-3.5 py-2.5 text-[14px] text-strong">
                Add {push.all.missing.join(" and ")} to the <code className="font-mono text-[13px]">.env</code> file in the project root and restart the dev server to send.
              </p>
            )}
            {push.all.companies.length === 0 ? (
              <p className="text-[14px] text-muted-foreground">Nothing to send: every company on this list went out in the last 90 days.</p>
            ) : (
              <>
                <Summary p={push.all} />
                <ol className="mt-4 divide-y divide-border border-y border-border text-[13px]">
                  {(showAll ? push.all.companies : push.all.companies.slice(0, 8)).map((c) => (
                    <li key={c.key} className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 py-2.5 sm:grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1.1fr)]">
                      <span className="tabular pt-px text-right text-faint">{c.rank}</span>
                      <span className="min-w-0">
                        <span className="font-medium text-strong">{c.name}</span>
                        <span className="block truncate text-muted-foreground">{c.whyNow}</span>
                      </span>
                      <span className="col-start-2 mt-1.5 min-w-0 sm:col-start-3 sm:mt-0">
                        {c.people.length ? (
                          c.people.map((pp) => (
                            <span key={pp.name + pp.title} className="block truncate">
                              <span className="text-strong">{pp.name}</span> <span className="text-muted-foreground">· {pp.title}</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-faint">{push.all.ready ? "No HR contact found, skipped" : "Search runs once the keys are set"}</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ol>
                {push.all.companies.length > 8 && (
                  <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-2 text-[13px] font-medium text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand">
                    {showAll ? "Show fewer" : `Show all ${push.all.companies.length} companies`}
                  </button>
                )}
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <button type="button" className={primary} disabled={!push.all.ready || !push.all.leads} onClick={() => send(TEST_SIZE)}>
                    Send a test of {Math.min(TEST_SIZE, push.all.companies.length)}
                  </button>
                  <button type="button" className={secondary} disabled={!push.all.ready || !push.all.leads} onClick={() => send()}>
                    Send all {push.all.companies.length}
                  </button>
                  <button type="button" className={cn(btn, "border-transparent text-muted-foreground hover:text-strong")} onClick={() => setPush({ status: "idle" })}>
                    Cancel
                  </button>
                </div>
                <p className="mt-2 text-[13px] text-muted-foreground">The test sends the first {TEST_SIZE} companies above. Companies with nobody found are left out and stay on the list.</p>
              </>
            )}
          </div>
        )}

        {(push.status === "sending" || push.status === "processing") && (
          <p className="mt-5 flex items-center gap-2 border-t border-border pt-5 text-[14px] text-foreground/85">
            <ArrowsClockwise aria-hidden className="size-4 animate-spin text-muted-foreground" />
            {push.status === "sending"
              ? `Creating “${push.listName}” in Amplemarket…`
              : `Amplemarket is enriching the contacts for ${push.companies} companies${push.leads ? `, ${push.leads} ready so far` : ""}…`}
          </p>
        )}

        {push.status === "done" && (
          <p className="mt-5 flex items-start gap-2 border-t border-border pt-5 text-[14px] text-foreground/85">
            <CheckCircle aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0 text-brand" />
            <span>
              “{push.listName}” is ready in Amplemarket: <span className="tabular font-semibold text-strong">{push.leads}{push.more ? "+" : ""}</span> people
              for {push.companies} companies. Open Lead Lists in{" "}
              <a href="https://app.amplemarket.com" target="_blank" rel="noreferrer" className="text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand">
                Amplemarket
              </a>{" "}
              to add them to a sequence.
            </span>
          </p>
        )}
        {push.status === "error" && <Problem message={push.message} />}
      </div>
    </section>
  );
}

function Summary({ p }: { p: Preview }) {
  const found = p.companies.filter((c) => c.people.length).length;
  return (
    <p className="text-[14px] text-foreground/85">
      {p.ready ? (
        <>
          <span className="tabular font-semibold text-strong">{p.leads}</span> contacts at <span className="tabular font-semibold text-strong">{found}</span> of{" "}
          {p.companies.length} companies, best {p.perCompany} per company
          {found < p.companies.length && <span className="text-muted-foreground"> · {p.companies.length - found} with nobody found</span>}
        </>
      ) : (
        <>
          <span className="tabular font-semibold text-strong">{p.companies.length}</span> companies ready to search
        </>
      )}
      {p.skipped > 0 && <span className="text-muted-foreground"> · {p.skipped} skipped, sent recently</span>}
    </p>
  );
}

function Problem({ message }: { message: string }) {
  return (
    <p className="mt-4 flex items-start gap-2 text-[14px] text-strong">
      <WarningCircle aria-hidden weight="fill" className="mt-0.5 size-4 shrink-0 text-warn" />
      {message}
    </p>
  );
}
