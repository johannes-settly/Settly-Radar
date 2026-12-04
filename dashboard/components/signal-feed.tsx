"use client";

import Link from "next/link";
import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { SignalChip, StatusPill } from "@/components/ledger";
import { date, num } from "@/lib/format";
import type { Group, Status } from "@/lib/types";
import { cn } from "@/lib/utils";

export type FeedItem = { id: number; date: string; code: string | null; type: string; grp: Group; label: string; url: string | null; weight: number; companyId: string; company: string; status: Status | null };

const PAGE = 120;

export function SignalFeed({ items, types, initial = "all" }: { items: FeedItem[]; types: { code: string; name: string; n: number }[]; initial?: string }) {
  const [code, setCode] = useState(types.some((t) => t.code === initial) ? initial : "all");
  const [limit, setLimit] = useState(PAGE);
  const filtered = code === "all" ? items : items.filter((i) => i.code === code);
  const shown = filtered.slice(0, limit);
  const days = [...new Set(shown.map((i) => i.date))];

  return (
    <div className="grid gap-5 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav aria-label="Signal type" className="lg:sticky lg:top-6 lg:self-start">
        <ul className="flex gap-1 overflow-x-auto pb-1 lg:flex-col">
          {[{ code: "all", name: "All signals", n: items.length }, ...types].map((t) => (
            <li key={t.code}>
              <button
                type="button"
                aria-pressed={code === t.code}
                onClick={() => {
                  setCode(t.code);
                  setLimit(PAGE);
                }}
                className={cn(
                  "press flex w-full items-center gap-2 whitespace-nowrap rounded-[9px] px-2.5 py-2 text-left text-[13px]",
                  code === t.code ? "bg-white font-medium text-ink shadow-[0_1px_2px_rgb(38_45_64/.06)]" : "text-ink-2 hover:bg-white/60",
                )}
              >
                {t.code !== "all" ? <span className="font-mono text-[11px] text-ink-3">{t.code}</span> : null}
                <span className="min-w-0 truncate">{t.name}</span>
                <span className="ml-auto font-mono text-[11px] text-ink-3">{num(t.n)}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section className="card min-w-0 p-5 sm:p-6">
        {days.map((d) => (
          <div key={d} className="mb-6 last:mb-0">
            <h2 className="mb-2 flex items-baseline gap-2 text-[14px] font-semibold">
              {date(d)}
              <span className="font-mono text-[11px] font-normal text-ink-3">{num(shown.filter((i) => i.date === d).length)}</span>
            </h2>
            <ul className="divide-y divide-row">
              {shown
                .filter((i) => i.date === d)
                .map((i) => (
                  <li key={i.id} className="grid gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[minmax(0,180px)_minmax(0,1fr)_auto]">
                    <Link href={`/companies/${encodeURIComponent(i.companyId)}`} className="min-w-0 truncate font-display text-[13.5px] font-semibold hover:text-forest">
                      {i.company}
                    </Link>
                    <span className="flex min-w-0 items-start gap-2">
                      <SignalChip grp={i.grp} title={i.type}>
                        {i.code ?? i.type}
                      </SignalChip>
                      <span className="min-w-0 text-[13px] leading-snug text-ink-2">{i.label}</span>
                    </span>
                    <span className="flex items-center gap-3 text-[12px] text-ink-3">
                      {i.status ? <StatusPill status={i.status} /> : null}
                      <span className="font-mono">w {i.weight.toFixed(2)}</span>
                      {i.url ? (
                        <a href={i.url} target="_blank" rel="noreferrer" aria-label={`Source for ${i.company}`} className="text-forest hover:text-forest-deep">
                          <ExternalLink className="size-3.5" />
                        </a>
                      ) : null}
                    </span>
                  </li>
                ))}
            </ul>
          </div>
        ))}
        {!shown.length ? <p className="py-10 text-center text-[13px] text-ink-3">No signals of this type yet.</p> : null}
        {filtered.length > shown.length ? (
          <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="press mt-4 w-full rounded-[10px] border border-line py-2 font-display text-[13px] font-medium text-ink-2 hover:bg-row">
            Show {Math.min(PAGE, filtered.length - shown.length)} more of {num(filtered.length - shown.length)}
          </button>
        ) : null}
      </section>
    </div>
  );
}
