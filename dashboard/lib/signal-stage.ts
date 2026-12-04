export type Stage = "live" | "configured" | "waiting";

type StageInput = { live: boolean; duo: { connected: boolean; lastPush: { at: string } | null } | null };

// live: switched on, its Duo agent is connected and the Radar has pushed to it.
// configured: runs in the weekly run (scoring only, connected but not pushed yet, or switched off).
// waiting: has a Duo agent that does not exist in Amplemarket yet.
export function stageOf(c: StageInput): Stage {
  if (c.duo && !c.duo.connected) return "waiting";
  if (c.live && c.duo?.lastPush) return "live";
  return "configured";
}
