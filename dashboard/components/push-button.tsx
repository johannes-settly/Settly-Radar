"use client";

import { useState } from "react";
import { Send, X } from "lucide-react";
import { btn } from "@/components/ledger";

type Preview = { listName: string; companies: { key: string; name: string }[]; skipped: number; leads: number; perCompany: number; ready: boolean; missing: string[] };
type State = { step: "idle" } | { step: "loading" } | { step: "preview"; p: Preview } | { step: "sending" } | { step: "done"; sent: number; listName: string } | { step: "error"; message: string };

async function post(body: object) {
  const res = await fetch("/api/radar/push", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Push failed (${res.status}).`);
  return data;
}

export function PushButton() {
  const [s, setS] = useState<State>({ step: "idle" });

  const preview = async () => {
    setS({ step: "loading" });
    try {
      setS({ step: "preview", p: await post({ dryRun: true }) });
    } catch (e) {
      setS({ step: "error", message: e instanceof Error ? e.message : "Preview failed." });
    }
  };
  const send = async () => {
    setS({ step: "sending" });
    try {
      const r = await post({});
      setS({ step: "done", sent: r.sent ?? 0, listName: r.listName });
    } catch (e) {
      setS({ step: "error", message: e instanceof Error ? e.message : "Push failed." });
    }
  };

  if (s.step === "idle" || s.step === "loading")
    return (
      <button type="button" className={btn.primary} onClick={preview} disabled={s.step === "loading"}>
        <Send aria-hidden className="size-4" />
        {s.step === "loading" ? "Finding HR contacts…" : "Push to Amplemarket"}
      </button>
    );

  return (
    <div role="status" className="card flex max-w-[520px] flex-wrap items-center gap-3 px-4 py-3 text-[13px]">
      {s.step === "preview" ? (
        s.p.companies.length === 0 ? (
          <span className="text-ink-2">Nothing to push. All {s.p.skipped} companies went to Amplemarket in the last 90 days.</span>
        ) : !s.p.ready ? (
          <span className="text-ink-2">Add {s.p.missing.join(" and ")} to the project .env first.</span>
        ) : (
          <>
            <span className="min-w-0 flex-1 text-ink-2">
              {s.p.companies.length} companies, {s.p.leads} HR contacts ({s.p.perCompany} per company) into “{s.p.listName}”.
              {s.p.skipped ? ` ${s.p.skipped} skipped: pushed in the last 90 days.` : ""}
            </span>
            <button type="button" className={btn.primary} onClick={send}>
              Create lead list
            </button>
          </>
        )
      ) : s.step === "sending" ? (
        <span className="text-ink-2">Creating the lead list in Amplemarket…</span>
      ) : s.step === "done" ? (
        <span className="text-forest-mid">
          Sent {s.sent} companies to “{s.listName}”. Reload to see them marked as pushed.
        </span>
      ) : (
        <span className="text-red">{s.message}</span>
      )}
      {s.step !== "sending" ? (
        <button type="button" aria-label="Close" className="press ml-auto rounded-md p-1 text-ink-3 hover:bg-row" onClick={() => setS({ step: "idle" })}>
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
