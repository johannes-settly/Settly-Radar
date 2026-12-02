import type { Sys } from "@/data/workflow";

export const SNAPSHOT = "2 Dec 2026";

export type BuildState = "live" | "building" | "next";

export const BUILT: { state: BuildState; title: string; detail: string; when?: string }[] = [
  { state: "live", title: "One agreed market", detail: "13,086 IND recognised sponsors, 12,553 after removing staffing, education and foreign-only entries.", when: "IND register of 3 Nov" },
  { state: "live", title: "Base list for Duo’s own agents", detail: "6,027 companies with a domain: 4,811 Dutch, 1,216 under a foreign parent’s domain. Duo’s job, growth, news and funding agents watch only these.", when: "Built 1 Dec" },
  { state: "live", title: "First Settly signal in Duo", detail: "New recognised sponsor: 104 companies joined the register in November. Its own Duo agent is connected and the first company went out today.", when: "Live 2 Dec" },
  { state: "live", title: "Monday list on real data", detail: "718 companies with a reason this week, 35 ranked for the list, plus 10 HubSpot deals due for a new attempt.", when: "Week of 30 Nov" },
  { state: "building", title: "Domains for the rest of the market", detail: "5,459 sponsors still have no website domain, so Duo can’t watch them yet. Next search after the credit reset.", when: "From 19 Dec" },
  { state: "next", title: "Four more Settly agents", detail: "Re-engage deal, Not a sponsor yet, New Dutch entity, Fast hiring small team. Same set-up as the first one." },
  { state: "next", title: "Top-up agent and the Sunday run", detail: "“Settly · Best fit” fills the week when signals fall short, and the whole run moves to Vercel with Supabase." },
];

export const COVERAGE = {
  tam: 13_086,
  sam: 12_553,
  parts: [
    { key: "watched", label: "Watched by Duo", n: 6_027, tone: "bg-brand", note: "Has a domain and is on the base list" },
    { key: "nodomain", label: "No domain yet", n: 5_459, tone: "bg-[repeating-linear-gradient(135deg,var(--color-faint)_0_2px,transparent_2px_7px)]", note: "Invisible to Duo until we find the website" },
    { key: "customer", label: "Customer or open deal", n: 655, tone: "bg-src-slide", note: "Left out on purpose" },
    { key: "dupe", label: "Same domain as another entry", n: 412, tone: "bg-muted-foreground/60", note: "Counted once under the other entry" },
  ],
  before: [
    { label: "Sales Navigator", n: 2_500, note: "About 20% of the market, Marieke’s estimate" },
    { label: "Amplemarket out of the box", n: 861, note: "NL HQ, 51+ staff, growing. No sign of international hiring" },
    { label: "Radar base list today", n: 6_027, note: "IND sponsors with a domain, every size" },
    { label: "Radar when domains are done", n: 11_486, note: "Every sponsor we can sell to" },
  ],
  week: [
    { label: "Had a signal this week", n: 702 },
    { label: "Ranked for the Monday list", n: 35 },
    { label: "Sent to a Settly agent so far", n: 1 },
  ],
};

export type Beat = { cadence: string; when: string; items: { text: string; sys: Sys }[] };

export const RHYTHM: Beat[] = [
  {
    cadence: "Every day",
    when: "Amplemarket, on its own",
    items: [
      { text: "Duo’s own agents fire on job openings, headcount growth, news, funding and new HR leads, but only for base-list companies", sys: "amplemarket" },
      { text: "Reps approve Duo’s drafts and send", sys: "amplemarket" },
      { text: "A reply or booked meeting goes to HubSpot", sys: "hubspot" },
    ],
  },
  {
    cadence: "Every Sunday",
    when: "Radar, 22:00",
    items: [
      { text: "Collect new job ads, HubSpot deals and new Dutch offices", sys: "web" },
      { text: "Score fit × timing, drop anyone in cooldown", sys: "radar" },
      { text: "Send each company to the Settly agent of its strongest signal", sys: "radar" },
      { text: "Count each rep’s backlog and top up to target", sys: "radar" },
    ],
  },
  {
    cadence: "Every month",
    when: "First Sunday",
    items: [
      { text: "Compare the new IND register with last month’s: new sponsors become a signal", sys: "web" },
      { text: "Rebuild the base list and upload it to Duo’s agents", sys: "radar" },
      { text: "Release companies whose cooldown ended", sys: "radar" },
    ],
  },
];

export const BACKLOG = {
  target: 30,
  perRep: 15,
  layers: [
    { label: "Settly signals", n: 14, tone: "bg-brand", note: "Our 5 agents, max 15 each" },
    { label: "Duo’s own signals", n: 9, tone: "bg-src-amp", note: "Job, growth, news, funding" },
    { label: "Top-up: best fit", n: 7, tone: "bg-faint/60", note: "Only what’s still missing" },
  ],
};

export type Node = { key: string; title: string; sys: Sys; lines: string[] };

export const ARCH: { col: string; nodes: Node[] }[] = [
  {
    col: "Sources",
    nodes: [
      { key: "ind", title: "IND register", sys: "web", lines: ["Monthly CSV", "Every sponsor"] },
      { key: "web", title: "Job ads and news", sys: "web", lines: ["NFIA, Brainport, IQ", "Firecrawl"] },
      { key: "hs", title: "HubSpot", sys: "hubspot", lines: ["Deals, owners", "Last contact"] },
    ],
  },
  {
    col: "Radar",
    nodes: [
      { key: "worker", title: "Sunday worker", sys: "radar", lines: ["Vercel Schedule", "Collect → score → route"] },
      { key: "db", title: "Supabase", sys: "radar", lines: ["companies · signals", "sends · cooldowns"] },
    ],
  },
  {
    col: "Outreach",
    nodes: [
      { key: "duo", title: "Duo agents", sys: "amplemarket", lines: ["5 Settly + 5 native", "Finds HR, drafts"] },
      { key: "rep", title: "Reps", sys: "amplemarket", lines: ["Approve and send", "Paul, Mahshad"] },
      { key: "crm", title: "HubSpot", sys: "hubspot", lines: ["Replies, meetings", "Owner takes over"] },
    ],
  },
];

export const FLOWS: { from: string; to: string; label: string }[] = [
  { from: "Sources", to: "Radar", label: "New facts per company" },
  { from: "Radar", to: "Outreach", label: "Company + reason, via the agent’s webhook" },
  { from: "Outreach", to: "Radar", label: "Contacted and replied webhooks set the cooldown" },
];

export type CycleStep = { title: string; detail: string; days?: string; tone: "brand" | "amp" | "warn" | "slide" | "faint" };

export const CYCLE: CycleStep[] = [
  { title: "In the pool", detail: "Fits the market, waits for a reason", tone: "faint" },
  { title: "Sent to Duo", detail: "Radar posts it with the signal", tone: "brand" },
  { title: "In a sequence", detail: "Amplemarket’s contacted webhook sets the date", days: "up to 90 days", tone: "amp" },
  { title: "Cooldown", detail: "No reply: Radar stores the date it may come back", days: "90 more days", tone: "warn" },
  { title: "Back in the pool", detail: "Needs a new reason, not the one used last time", tone: "faint" },
];

export const EXITS = [
  { title: "Replied or booked", detail: "Moves to HubSpot. The rep owns it and Radar stops sending it.", tone: "slide" as const },
  { title: "Opted out", detail: "That person is on the exclusion list in Amplemarket and HubSpot. Never again.", tone: "faint" as const },
  { title: "Rep set a date", detail: "A re-engage date in HubSpot beats any cooldown Radar works out.", tone: "slide" as const },
];

export const CUT = [
  { stage: "Before anyone replies", home: "Amplemarket + Supabase", why: "Duo holds the people and the sequence. Supabase holds the company, its signals and its cooldown date." },
  { stage: "After a reply", home: "HubSpot", why: "A real conversation, owned by a rep. Radar only reads it." },
];

export const QUESTIONS = [
  "Is 90 days of rest after a sequence right, or should it depend on why there was no reply?",
  "Do reps want to see the cooldown date in HubSpot, as a label in Amplemarket, or both?",
  "When a rep sets their own re-engage date, should Radar ever overrule it? Today it never does.",
];
