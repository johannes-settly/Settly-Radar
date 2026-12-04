import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Group, Status } from "@/lib/types";

export function PageHeader({ title, note, actions }: { title: string; note?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.025em]">{title}</h1>
        {note ? <p className="mt-1 max-w-[70ch] text-[14px] text-ink-3">{note}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
  title,
  note,
  action,
  children,
  className,
}: {
  title?: React.ReactNode;
  note?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("card min-w-0 p-5 sm:p-6", className)}>
      {title ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{title}</h2>
            {note ? <p className="mt-0.5 text-[13px] text-ink-3">{note}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type RowStatus = Status | "none";

const STATUS: Record<RowStatus, [string, string]> = {
  list: ["On list", "text-forest-mid bg-forest-soft"],
  reengage: ["Re-engage", "text-amber bg-amber-soft"],
  cooldown: ["Cooldown", "text-ink-3 bg-row"],
  attempt: ["Attempt running", "text-blue bg-blue-soft"],
  wait: ["No signal yet", "text-ink-3 bg-row"],
  out: ["Out", "text-red bg-red-soft"],
  none: ["Not in run", "text-ink-3 bg-white ring-1 ring-inset ring-line"],
};

export const ORIGIN_LABEL: Record<string, string> = {
  ind: "IND sponsor register",
  job_search: "Job ad search",
  hubspot: "HubSpot history",
  s06: "NFIA news",
  icp_sheet: "ICP workbook",
  manual: "Added by hand",
};

export function StatusPill({ status, className }: { status: RowStatus; className?: string }) {
  const [label, tone] = STATUS[status];
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-[9px] py-[3px] text-[11px] font-semibold", tone, className)}>{label}</span>;
}

export const GROUP_TONE: Record<Group, string> = {
  hiring: "text-forest-deep bg-forest-soft",
  sponsor: "text-blue bg-blue-soft",
  reengage: "text-amber bg-amber-soft",
  growth: "text-ink-2 bg-row",
  people: "text-ink-2 bg-row",
  intent: "text-ink-2 bg-row",
  rule: "text-ink-3 bg-row",
};

export const GROUP_DOT: Record<Group, string> = {
  hiring: "#0f7a54",
  sponsor: "#1d6fa8",
  reengage: "#c27a1a",
  growth: "#8a93a8",
  people: "#8a93a8",
  intent: "#8a93a8",
  rule: "#8a93a8",
};

export function SignalChip({ grp, children, title }: { grp: Group; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-[3px] text-[11.5px] font-medium", GROUP_TONE[grp])}>
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-80" />
      {children}
    </span>
  );
}

export function Owner({ name, suggested }: { name: string | null; suggested?: boolean }) {
  if (!name) return <span className="text-[13px] text-ink-4">Unassigned</span>;
  const tone = name === "Paul" ? "bg-forest" : "bg-sea";
  return (
    <span className="inline-flex items-center gap-2 text-[13px] text-ink-2" title={suggested ? "Suggested by round-robin; not set in HubSpot" : "Owner in HubSpot"}>
      <span aria-hidden className={cn("grid size-5 place-items-center rounded-full text-[10px] font-semibold text-white", tone)}>{name.slice(0, 1)}</span>
      {name}
      {suggested ? <span className="text-[11px] text-ink-4">suggested</span> : null}
    </span>
  );
}

export function Meter({ label, value, max, detail }: { label: React.ReactNode; value: number; max: number; detail?: React.ReactNode }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="grid gap-1.5">
      <div className="flex justify-between gap-3 text-[12.5px] text-ink-2">
        <span>{label}</span>
        <span className="font-mono tabular text-ink-3">{detail ?? `${value} / ${max}`}</span>
      </div>
      <div className="h-[5px] overflow-hidden rounded-full bg-shell-deep">
        <div className="meter-fill h-full rounded-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function Stat({ label, value, sub }: { label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[12.5px] text-ink-3">{label}</div>
      <div className="mt-0.5 font-display text-[22px] font-medium leading-tight tracking-[-0.02em] tabular">{value}</div>
      {sub ? <div className="text-[12px] text-ink-4">{sub}</div> : null}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card grid gap-2 p-8">
      <h2 className="text-[18px] font-semibold">{title}</h2>
      <div className="max-w-[62ch] text-[14px] leading-relaxed text-ink-3">{children}</div>
    </div>
  );
}

export function CompanyLink({ id, name, sub }: { id: string; name: string; sub?: React.ReactNode }) {
  return (
    <Link href={`/companies/${encodeURIComponent(id)}`} className="group block min-w-0">
      <span className="block truncate font-display text-[13.5px] font-semibold text-ink group-hover:text-forest">{name}</span>
      {sub ? <span className="block truncate font-mono text-[11px] text-ink-3">{sub}</span> : null}
    </Link>
  );
}

export function Bar({ value, max, tone = "bg-forest" }: { value: number; max: number; tone?: string }) {
  return (
    <span className="block h-2 rounded-full" aria-hidden>
      <span className={cn("block h-2 rounded-full", tone)} style={{ width: `${Math.max(2, (value / Math.max(1, max)) * 100)}%` }} />
    </span>
  );
}

export const btn = {
  primary: "press inline-flex h-9 items-center gap-2 rounded-[10px] bg-strong px-3.5 font-display text-[13.5px] font-medium text-white shadow-[0_1px_2px_rgb(38_45_64/.18),0_10px_24px_-12px_rgb(4_70_52/.55)] hover:bg-[#262d40] disabled:opacity-50",
  secondary: "press inline-flex h-9 items-center gap-2 rounded-[10px] border border-line bg-white px-3.5 font-display text-[13.5px] font-medium text-ink hover:bg-row disabled:opacity-50",
};

export function Change({ now, prev, className }: { now: number; prev: number | null; className?: string }) {
  if (prev == null) return <span className={cn("text-[11.5px] text-ink-4", className)}>No data last week</span>;
  const diff = now - prev;
  const label = prev === 0 ? (now ? "New" : "0%") : `${Math.abs(Math.round((diff / prev) * 100))}%`;
  const Icon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : null;
  return (
    <span
      title={`${now.toLocaleString("en-GB")} now, ${prev.toLocaleString("en-GB")} last week`}
      className={cn(
        "inline-flex items-center gap-0.5 whitespace-nowrap rounded-full px-1.5 py-[2px] font-mono text-[11px] font-medium tabular",
        diff > 0 ? "bg-forest-soft text-forest-deep" : diff < 0 ? "bg-amber-soft text-amber" : "bg-row text-ink-3",
        className,
      )}
    >
      {Icon ? <Icon aria-hidden strokeWidth={2.5} className="size-3" /> : null}
      <span className="sr-only">{diff > 0 ? "Up" : diff < 0 ? "Down" : "No change"}</span>
      {label}
    </span>
  );
}
