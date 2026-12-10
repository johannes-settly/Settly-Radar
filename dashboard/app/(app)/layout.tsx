import { Suspense } from "react";
import { LogOut } from "lucide-react";
import { Sidebar } from "@/components/shell";
import { signOut } from "@/app/login/actions";
import { currentAdmin } from "@/lib/auth";
import { loadTables } from "@/lib/db";
import { latestRun } from "@/lib/queries";
import { date } from "@/lib/format";

async function SourceStatus() {
  const { source, tables, error } = await loadTables();
  const run = latestRun(tables);
  const label = source === "supabase" ? (error ? "Supabase error" : "Supabase") : source === "local" ? "Local files" : "No data";
  return (
    <div className="grid gap-1 text-[12px] text-ink-3">
      <span className="flex items-center gap-2">
        <span aria-hidden className={source === "supabase" && !error ? "size-1.5 rounded-full bg-forest" : "size-1.5 rounded-full bg-amber"} />
        {label}
      </span>
      {run ? <span className="font-mono text-[11px]">Scores: week of {date(run.week_of)}, rules {run.rules}</span> : null}
    </div>
  );
}

async function Account() {
  const email = await currentAdmin();
  if (!email) return null;
  return (
    <form action={signOut} className="flex items-center justify-between gap-2 border-t border-line pt-3">
      <span className="min-w-0 truncate text-[12px] text-ink-3" title={email}>
        {email}
      </span>
      <button type="submit" aria-label="Sign out" title="Sign out" className="press shrink-0 rounded-md p-1.5 text-ink-3 transition-colors duration-150 hover:bg-white/70 hover:text-ink">
        <LogOut aria-hidden className="size-4" strokeWidth={1.7} />
      </button>
    </form>
  );
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto grid max-w-[1560px] grid-cols-[minmax(0,1fr)] lg:grid-cols-[232px_minmax(0,1fr)]">
      <Suspense fallback={<div className="hidden lg:block" />}>
        <Sidebar
          footer={
            <div className="grid gap-4">
              <Suspense fallback={<span className="text-[12px] text-ink-4">Checking data…</span>}>
                <SourceStatus />
              </Suspense>
              <Suspense fallback={null}>
                <Account />
              </Suspense>
            </div>
          }
        />
      </Suspense>
      <main className="min-w-0 px-4 pt-4 pb-16 sm:px-6 lg:px-8 lg:pt-7">{children}</main>
    </div>
  );
}
