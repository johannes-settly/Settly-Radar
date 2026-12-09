import { PUSH_TZ } from "./duo-push.ts";
import type { DuoRunRow, Tables } from "./types.ts";

export type Pair = { now: number; prev: number };
export type SundayRow = {
  code: string;
  name: string;
  agent: string | null;
  caught: Pair;
  sent: Pair;
  status: DuoRunRow["status"] | null;
  waiting: number;
  note: string | null;
};
export type SundayRun = {
  sunday: string;
  prevSunday: string;
  caught: Pair;
  sent: Pair;
  started: Pair;
  waiting: number;
  recorded: boolean;
  rows: SundayRow[];
};

const local = new Intl.DateTimeFormat("sv-SE", { timeZone: PUSH_TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const amsterdam = (iso: string | Date) => local.format(typeof iso === "string" ? new Date(iso) : iso);
const shift = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// A Sunday's cycle runs from just after the previous Sunday's 10:00 push to just after its own (11:00 local leaves room for the run to finish).
const CUTOFF = "11:00:00";

export function lastSunday(now: Date): string {
  const [day, time] = amsterdam(now).split(" ");
  const back = new Date(`${day}T00:00:00Z`).getUTCDay();
  const sunday = shift(day, -back);
  return back === 0 && time < "10:00:00" ? shift(sunday, -7) : sunday;
}

export function sundayRun(t: Tables, now: Date): SundayRun {
  const sunday = lastSunday(now);
  const prevSunday = shift(sunday, -7);
  const edge = (day: string) => `${day} ${CUTOFF}`;
  const cycle = (iso: string): "now" | "prev" | null => {
    const at = amsterdam(iso);
    if (at > edge(prevSunday) && at <= edge(sunday)) return "now";
    if (at > edge(shift(prevSunday, -7)) && at <= edge(prevSunday)) return "prev";
    return null;
  };

  const types = t.signal_types.filter((s) => s.live && s.kind && s.tool !== "Amplemarket");
  const agentCode = new Map<string, string>();
  for (const s of types) if (s.duo_agent && !agentCode.has(s.duo_agent)) agentCode.set(s.duo_agent, s.code);

  const caught = new Map<string, Pair>();
  const notes = new Map<string, { at: string; note: string }>();
  for (const r of t.signal_runs) {
    const c = cycle(r.ran_at);
    if (!c) continue;
    const p = caught.get(r.kind) ?? { now: 0, prev: 0 };
    p[c] += r.new;
    caught.set(r.kind, p);
    if (c === "now" && r.note && (notes.get(r.kind)?.at ?? "") < r.ran_at) notes.set(r.kind, { at: r.ran_at, note: r.note });
  }

  const sentSets = new Map<string, { now: Set<string>; prev: Set<string> }>();
  const allSent = { now: new Set<string>(), prev: new Set<string>() };
  for (const p of t.pushes) {
    if (p.channel !== "duo" || !p.list_name) continue;
    const c = cycle(p.pushed_at);
    if (!c) continue;
    allSent[c].add(p.company_id);
    const code = agentCode.get(p.list_name);
    if (!code) continue;
    const s = sentSets.get(code) ?? { now: new Set(), prev: new Set() };
    s[c].add(p.company_id);
    sentSets.set(code, s);
  }

  const latest = new Map<string, DuoRunRow>();
  for (const r of t.duo_runs) {
    if (cycle(r.ran_at) !== "now") continue;
    const prev = latest.get(r.code);
    if (!prev || r.ran_at > prev.ran_at) latest.set(r.code, r);
  }

  const zero = (): Pair => ({ now: 0, prev: 0 });
  const rows: SundayRow[] = [];
  for (const s of types) {
    const ownsAgent = s.duo_agent ? agentCode.get(s.duo_agent) === s.code : false;
    const c = caught.get(s.kind!) ?? zero();
    if (!ownsAgent && !c.now && !c.prev) continue;
    const sent = sentSets.get(s.code);
    const run = latest.get(s.code);
    rows.push({
      code: s.code,
      name: s.name,
      agent: s.duo_agent ?? null,
      caught: c,
      sent: sent ? { now: sent.now.size, prev: sent.prev.size } : zero(),
      status: run?.status ?? null,
      waiting: run?.waiting ?? 0,
      note: run?.error ?? notes.get(s.kind!)?.note ?? null,
    });
  }

  const started = zero();
  for (const q of t.amplemarket_sequences) {
    if (q.origin !== "duo") continue;
    const c = cycle(q.created_at);
    if (c) started[c]++;
  }

  return {
    sunday,
    prevSunday,
    caught: rows.reduce((a, r) => ({ now: a.now + r.caught.now, prev: a.prev + r.caught.prev }), zero()),
    sent: { now: allSent.now.size, prev: allSent.prev.size },
    started,
    waiting: [...latest.values()].reduce((a, r) => a + r.waiting, 0),
    recorded: latest.size > 0,
    rows,
  };
}
