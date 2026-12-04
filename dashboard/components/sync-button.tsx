"use client";

import { useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { syncNow, type SyncResult } from "@/app/(app)/companies/actions";
import { btn } from "@/components/ledger";
import { date } from "@/lib/format";
import { cn } from "@/lib/utils";

export function SyncButton({ lastSync }: { lastSync: string | null }) {
  const [result, setResult] = useState<SyncResult | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" disabled={pending} onClick={() => start(async () => setResult(await syncNow()))} className={btn.secondary}>
        <RefreshCw aria-hidden className={cn("size-4 text-ink-3", pending && "animate-spin motion-reduce:animate-none")} strokeWidth={1.8} />
        {pending ? "Syncing Amplemarket…" : "Sync Amplemarket"}
      </button>
      <p aria-live="polite" className={cn("text-right text-[12px]", result && !result.ok ? "text-red" : "text-ink-3")}>
        {result
          ? result.ok
            ? `${result.duo} Duo picks: ${result.matched} matched, ${result.created} new companies.`
            : result.error
          : lastSync
            ? `Last synced ${date(lastSync)}`
            : "Not synced yet"}
      </p>
    </div>
  );
}
