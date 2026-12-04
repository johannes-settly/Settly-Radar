import { Empty } from "@/components/ledger";
import type { Loaded } from "@/lib/db";

export function NoData({ loaded }: { loaded: Loaded }) {
  if (loaded.error)
    return (
      <Empty title="Supabase did not answer">
        <p>{loaded.error}</p>
        <p className="mt-2">Check SUPABASE_URL and SUPABASE_SECRET_KEY in the .env file in the project root, and that the migration in supabase/migrations has been applied.</p>
      </Empty>
    );
  return (
    <Empty title="No Radar run loaded yet">
      <p>
        Run the weekly pipeline (data/pipeline/07_radar_week.py) to create a run, then load it into Supabase with <code className="font-mono text-[12.5px]">npm run load</code> in dashboard/.
        Until Supabase keys are set, the dashboard reads the newest run from data/radar/.
      </p>
    </Empty>
  );
}
