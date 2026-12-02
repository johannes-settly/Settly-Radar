"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowsClockwise, CheckCircle, DownloadSimple, WarningCircle } from "@phosphor-icons/react";
import { cn } from "cn";

type AgentRow = {
  key: string;
  label: string;
  why: string;
  env: string;
  configured: boolean;
  ready: number;
  companies: { key: string; name: string; whyNow: string }[];
};

type Base = {
  ind_list: number;
  ind_lists?: number[];
  presponsor_list: number;
  foreign_list?: number;
  sam: number;
  no_domain: number;
  customer_or_open_deal: number;
  domain_web?: number;
  date: string;
} | null;
type Data = { weekOf: string; perAgent: number; base: Base; agents: AgentRow[] };
type Msg = { kind: "ok" | "error"; text: string };

const btn =
  "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring/25 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50";
const primary = cn(btn, "border-primary bg-primary text-primary-foreground hover:bg-primary/85");
const secondary = cn(btn, "border-border bg-card text-strong hover:border-foreground/25");

export function DuoPanel({ onChanged }: { onChanged: () => void }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<Record<string, Msg>>({});
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/duo", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function act(agent: string, mode: "test" | "send") {
    setBusy(`${agent}:${mode}`);
    try {
      const res = await fetch("/api/duo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ agent, mode }) });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setMsg((m) => ({
        ...m,
        [agent]: {
          kind: "ok",
          text: mode === "test" ? "Test sent. Check the agent's Signal step in Amplemarket for the field mapping." : `${json.sent} companies sent to Duo. Leads show up in the Duo Copilot feed within about an hour.`,
        },
      }));
      if (mode === "send") {
        onChanged();
        await load();
      }
    } catch (e) {
      setMsg((m) => ({ ...m, [agent]: { kind: "error", text: (e as Error).message } }));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section aria-labelledby="duo-title" className="surface mt-6 px-5 py-5 sm:px-6">
      <h3 id="duo-title" className="font-display text-lg font-semibold text-strong">
        Send to Duo
      </h3>
      <p className="mt-1 max-w-[70ch] text-[14px] leading-relaxed text-muted-foreground">
        Five Settly signals Amplemarket can’t see, each to its own Duo agent. Duo picks the HR contacts and writes the message. Max {data?.perAgent ?? 15} per agent a
        week; a company sent once is skipped for 90 days. Setup and prompts: <code className="font-mono text-[13px]">research/duo-agents-setup.md</code>.
      </p>

      {error && <Line msg={{ kind: "error", text: error }} />}

      <ul className="mt-4 divide-y divide-border border-y border-border">
        {(data?.agents ?? []).map((a) => (
          <li key={a.key} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setOpen(open === a.key ? null : a.key)}
                  aria-expanded={open === a.key}
                  disabled={!a.ready}
                  className="rounded text-left text-[15px] font-medium text-strong outline-none focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-default"
                >
                  {a.label}
                  <span className="tabular ml-2 font-normal text-muted-foreground">{a.ready ? `${Math.min(a.ready, data?.perAgent ?? 15)} this week` : "none this week"}</span>
                </button>
                <p className="text-[13px] text-muted-foreground">
                  {a.why}
                  {!a.configured && (
                    <>
                      {" · "}
                      <span className="text-strong">add {a.env} to .env</span>
                    </>
                  )}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className={secondary} disabled={!a.configured || busy !== null} onClick={() => act(a.key, "test")}>
                  {busy === `${a.key}:test` && <ArrowsClockwise aria-hidden className="size-3.5 animate-spin" />}
                  Send test
                </button>
                <button type="button" className={primary} disabled={!a.configured || !a.ready || busy !== null} onClick={() => act(a.key, "send")}>
                  {busy === `${a.key}:send` && <ArrowsClockwise aria-hidden className="size-3.5 animate-spin" />}
                  Send {Math.min(a.ready, data?.perAgent ?? 15) || ""}
                </button>
              </div>
            </div>
            {open === a.key && (
              <ol className="mt-2 space-y-1 pl-1 text-[13px]">
                {a.companies.map((c) => (
                  <li key={c.key} className="truncate">
                    <span className="font-medium text-strong">{c.name}</span> <span className="text-muted-foreground">{c.whyNow}</span>
                  </li>
                ))}
              </ol>
            )}
            {msg[a.key] && <Line msg={msg[a.key]} />}
          </li>
        ))}
        {!data && !error && (
          <li className="py-3">
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
          </li>
        )}
      </ul>

      <div className="mt-5">
        <h4 className="text-[15px] font-medium text-strong">Base lists for Duo’s own agents</h4>
        <p className="mt-1 max-w-[70ch] text-[13px] leading-relaxed text-muted-foreground">
          Upload as the “Current Company” filter on Job openings, Headcount growth, News and events, Funding and Recent job changes, so they only fire on Settly’s market.
          {data?.base &&
            ` ${data.base.sam.toLocaleString("en-GB")} IND sponsors in the SAM; ${data.base.customer_or_open_deal} customers or open deals left out, ${data.base.no_domain.toLocaleString("en-GB")} without a domain yet${data.base.domain_web ? ` (${data.base.domain_web.toLocaleString("en-GB")} found by web search)` : ""}. Amplemarket takes 5,000 companies per agent filter, so each list needs its own copy of the agent.${data.base.foreign_list ? ` Foreign HQ holds Dutch branches found under their global parent’s domain; give that list its own agents with Netherlands-only settings.` : ""}`}
        </p>
        {data?.base ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {(data.base.ind_lists ?? [data.base.ind_list]).map((n, i) => (
              <a key={i} className={secondary} href={`/api/duo/base?list=ind_${i + 1}`}>
                <DownloadSimple aria-hidden className="size-3.5" />
                IND sponsors {i + 1} · {n.toLocaleString("en-GB")}
              </a>
            ))}
            {!!data.base.foreign_list && (
              <a className={secondary} href="/api/duo/base?list=foreign" title="Web-search matches whose HQ is abroad: the domain is the global parent. Use NL-only agent settings.">
                <DownloadSimple aria-hidden className="size-3.5" />
                Foreign HQ · {data.base.foreign_list.toLocaleString("en-GB")}
              </a>
            )}
            <a className={secondary} href="/api/duo/base?list=presponsor">
              <DownloadSimple aria-hidden className="size-3.5" />
              Pre-sponsors · {data.base.presponsor_list}
            </a>
          </div>
        ) : (
          <p className="mt-2 text-[13px] text-muted-foreground">
            Not built yet: <code className="font-mono">python3 data/pipeline/11_base_list.py</code>
          </p>
        )}
      </div>
    </section>
  );
}

function Line({ msg }: { msg: Msg }) {
  const Icon = msg.kind === "ok" ? CheckCircle : WarningCircle;
  return (
    <p className="mt-2 flex items-start gap-2 text-[13px] text-foreground/85">
      <Icon aria-hidden weight="fill" className={cn("mt-0.5 size-4 shrink-0", msg.kind === "ok" ? "text-brand" : "text-warn")} />
      {msg.text}
    </p>
  );
}
