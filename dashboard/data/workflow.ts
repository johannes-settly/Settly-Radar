export type Sys = "web" | "radar" | "hubspot" | "amplemarket";

export const SYSTEMS: { key: Sys; name: string; role: string }[] = [
  { key: "web", name: "Registers and web", role: "IND, KvK, career pages, agency news" },
  { key: "radar", name: "Radar", role: "Our crawler and account table. Companies only" },
  { key: "hubspot", name: "HubSpot", role: "System of record: owner, stage, deals, activity" },
  { key: "amplemarket", name: "Amplemarket", role: "People, contact data, sequences, Duo signals" },
];

export const SYS_NAME: Record<Sys, string> = Object.fromEntries(SYSTEMS.map((s) => [s.key, s.name])) as Record<Sys, string>;

export type Step = { from: Sys; to: Sys; title: string; fields: string[]; note?: string };
export type Phase = { key: string; when: string; cadence: string; steps: Step[] };

export const PHASES: Phase[] = [
  {
    key: "month",
    when: "Monthly",
    cadence: "After the IND update",
    steps: [
      {
        from: "web",
        to: "radar",
        title: "New companies on the IND sponsor register",
        fields: ["kvk_number", "name", "ind_since"],
      },
      {
        from: "radar",
        to: "radar",
        title: "Keep the ones that fit",
        fields: ["hq_nl", "headcount ≥ 51"],
        note: "Headcount from one Amplemarket company export, by hand",
      },
    ],
  },
  {
    key: "week",
    when: "Weekly",
    cadence: "Sunday night",
    steps: [
      {
        from: "web",
        to: "radar",
        title: "Crawl their career pages",
        fields: ["visa or relocation in an ad", "signal_date"],
      },
      {
        from: "radar",
        to: "radar",
        title: "Score each company",
        fields: ["radar_score"],
        note: "Fit, plus how fresh the newest signal is",
      },
      {
        from: "radar",
        to: "hubspot",
        title: "Update the company in HubSpot",
        fields: ["radar_score", "radar_signal", "radar_signal_date"],
        note: "Matched on domain. Three new properties",
      },
    ],
  },
  {
    key: "monday",
    when: "Monday",
    cadence: "Reps start the week",
    steps: [
      {
        from: "hubspot",
        to: "hubspot",
        title: "One saved list: Radar this week",
        fields: ["radar_score", "lifecyclestage", "hs_num_open_deals", "notes_last_contacted"],
        note: "Not a customer, no open deal, no contact in 120 days. Sorted by score",
      },
      {
        from: "hubspot",
        to: "amplemarket",
        title: "Rep picks people and starts a sequence",
        fields: ["company", "radar_signal"],
        note: "The signal is the reason in the first line",
      },
    ],
  },
  {
    key: "during",
    when: "Monday to Friday",
    cadence: "As it happens",
    steps: [
      {
        from: "amplemarket",
        to: "hubspot",
        title: "Emails, replies and meetings are logged",
        fields: ["notes_last_contacted"],
        note: "Existing integration. This restarts the 120 days",
      },
      {
        from: "hubspot",
        to: "hubspot",
        title: "Meeting booked: the rep opens a deal",
        fields: ["hs_num_open_deals"],
        note: "The company leaves the list until the deal closes",
      },
    ],
  },
];

export const STATES: { key: string; label: string; note: string; sys: Sys }[] = [
  { key: "new", label: "New", note: "Found in the IND register or by the crawler", sys: "radar" },
  { key: "eligible", label: "Eligible", note: "Passes fit and all re-contact gates", sys: "radar" },
  { key: "selected", label: "Monday list", note: "Top priority, within rep capacity", sys: "radar" },
  { key: "in_sequence", label: "In sequence", note: "Duo finds people, the rep sends", sys: "amplemarket" },
];

export type Dest = "opportunity" | "nurture" | "cooldown" | "eligible" | "customer";

export const DEST_LABEL: Record<Dest, string> = {
  opportunity: "Opportunity",
  nurture: "Nurture",
  cooldown: "Cooldown",
  eligible: "Eligible",
  customer: "Customer",
};

export type Outcome = {
  label: string;
  how: string;
  dest: Dest;
  wait: { from: number; to: number } | "open" | "never";
  waitLabel: string;
  fields: string[];
  sys: Sys;
  early: string;
};

export const OUTCOMES: Outcome[] = [
  {
    label: "Meeting booked",
    how: "Deal created in HubSpot",
    dest: "opportunity",
    wait: "open",
    waitLabel: "While the deal is open",
    fields: ["lifecyclestage", "hs_num_open_deals"],
    sys: "hubspot",
    early: "Only if the deal is lost",
  },
  {
    label: "Positive reply, no meeting yet",
    how: "Reply tagged positive in Amplemarket",
    dest: "nurture",
    wait: { from: 30, to: 30 },
    waitLabel: "30 days, rep follows up by hand",
    fields: ["radar_reengage_on"],
    sys: "hubspot",
    early: "No. The rep owns it",
  },
  {
    label: "“Not now”",
    how: "Reply tagged negative, with a reason",
    dest: "nurture",
    wait: { from: 180, to: 180 },
    waitLabel: "Rep sets the date, 180 days by default",
    fields: ["radar_reengage_on"],
    sys: "hubspot",
    early: "No. The rep's date wins",
  },
  {
    label: "No reply",
    how: "Full sequence sent, nothing back",
    dest: "cooldown",
    wait: { from: 120, to: 120 },
    waitLabel: "120 days",
    fields: ["radar_cooldown_until"],
    sys: "radar",
    early: "Yes, with a strong new signal after 30 days",
  },
  {
    label: "Bounced or wrong person",
    how: "Bounce or “not me” reply",
    dest: "eligible",
    wait: { from: 7, to: 7 },
    waitLabel: "Next Monday, with another person",
    fields: ["last_outcome"],
    sys: "amplemarket",
    early: "n/a",
  },
  {
    label: "Unsubscribed",
    how: "Opt-out link or request",
    dest: "cooldown",
    wait: { from: 120, to: 120 },
    waitLabel: "Company: 120 days. That person: never",
    fields: ["radar_cooldown_until", "exclusion list"],
    sys: "amplemarket",
    early: "Company as “no reply”, never that person",
  },
  {
    label: "Deal lost",
    how: "Closed-lost with a loss reason",
    dest: "nurture",
    wait: { from: 90, to: 300 },
    waitLabel: "By reason: timing 90, budget 180, competitor 300",
    fields: ["closed_lost_reason", "radar_reengage_on"],
    sys: "hubspot",
    early: "Yes, with a new HR lead (S07)",
  },
  {
    label: "Deal won",
    how: "Closed-won",
    dest: "customer",
    wait: "never",
    waitLabel: "Out of outbound for good",
    fields: ["lifecyclestage = customer"],
    sys: "hubspot",
    early: "No. Expansion is a separate motion",
  },
];

export const EARLY_RULES: { rule: string; field: string; sys: Sys }[] = [
  { rule: "At least 30 days since anyone contacted the company", field: "notes_last_contacted", sys: "hubspot" },
  { rule: "A strong signal (0.8 or more) detected after that contact: S01, S02, S06 or S07", field: "radar_signals", sys: "radar" },
  { rule: "No date set by a rep", field: "radar_reengage_on", sys: "hubspot" },
  { rule: "Fewer than 3 attempts in the last 12 months", field: "radar_attempts_12m", sys: "radar" },
];

export const GATES: { check: string; fields: string[]; sys: Sys; fail: string }[] = [
  { check: "Fits the ICP", fields: ["radar_tier ≠ out"], sys: "radar", fail: "Out for good: HQ or decisions abroad, competitor, agency, university" },
  { check: "Not a customer, no open deal", fields: ["lifecyclestage", "hs_num_open_deals"], sys: "hubspot", fail: "The owner handles it, not outbound" },
  { check: "Not in a sequence now", fields: ["in_active_sequence"], sys: "amplemarket", fail: "Wait until it ends" },
  { check: "30 days since the last contact", fields: ["notes_last_contacted"], sys: "hubspot", fail: "Hard floor, no exceptions" },
  { check: "Rep's date has passed", fields: ["radar_reengage_on"], sys: "hubspot", fail: "Wait. No signal overrides a rep's date" },
  { check: "Cooldown over, or a strong new signal", fields: ["radar_cooldown_until", "signal ≥ 0.8"], sys: "radar", fail: "Wait for the date" },
  { check: "Fewer than 3 attempts in 12 months", fields: ["radar_attempts_12m"], sys: "radar", fail: "Park until the oldest attempt is a year old" },
  { check: "A new angle", fields: ["radar_top_signal ≠ radar_last_signal_used"], sys: "radar", fail: "Wait for a new signal or a new person" },
];

export type Role = "sets" | "reads" | null;

export type FieldRow = {
  name: string;
  label: string;
  roles: Record<Exclude<Sys, "web">, Role>;
  cadence: string;
  decides: string;
  gate?: number;
};

export const FIELD_GROUPS: { label: string; rows: FieldRow[] }[] = [
  {
    label: "Identity",
    rows: [
      { name: "kvk_number", label: "KvK number", roles: { radar: "sets", hubspot: "reads", amplemarket: "reads" }, cadence: "Monthly", decides: "Join key between all three" },
      { name: "domain", label: "Website domain", roles: { radar: "reads", hubspot: "reads", amplemarket: "sets" }, cadence: "Monthly", decides: "How Amplemarket finds the company" },
    ],
  },
  {
    label: "Fit",
    rows: [
      { name: "radar_tier", label: "Tier", roles: { radar: "sets", hubspot: "reads", amplemarket: "reads" }, cadence: "Monthly", decides: "Out means never contacted. Sets weekly or monthly crawl", gate: 1 },
      { name: "radar_fit_score", label: "Fit score", roles: { radar: "sets", hubspot: "reads", amplemarket: "reads" }, cadence: "Monthly", decides: "Half of the priority" },
      { name: "fte_cohort", label: "FTE cohort", roles: { radar: "sets", hubspot: "reads", amplemarket: "reads" }, cadence: "Monthly", decides: "Which message variant" },
      { name: "headcount", label: "Headcount and growth", roles: { radar: "reads", hubspot: null, amplemarket: "sets" }, cadence: "Monthly", decides: "FTE band and the S04 signal" },
    ],
  },
  {
    label: "Owner and stage",
    rows: [
      { name: "hubspot_owner_id", label: "Owner", roles: { radar: "reads", hubspot: "sets", amplemarket: "reads" }, cadence: "Weekly", decides: "Who gets it. Owners keep their companies" },
      { name: "lifecyclestage", label: "Lifecycle stage", roles: { radar: "reads", hubspot: "sets", amplemarket: "reads" }, cadence: "Weekly", decides: "Customer or opportunity drops out", gate: 2 },
      { name: "hs_num_open_deals", label: "Open deals", roles: { radar: "reads", hubspot: "sets", amplemarket: null }, cadence: "Weekly", decides: "Any open deal drops out", gate: 2 },
    ],
  },
  {
    label: "Timing",
    rows: [
      { name: "S01 S02 S06 S14 S15 S19", label: "Our signals", roles: { radar: "sets", hubspot: null, amplemarket: "reads" }, cadence: "Weekly", decides: "Timing score. Strong ones pushed mid-week" },
      { name: "S03–S09 S13 S18", label: "Duo signals", roles: { radar: "reads", hubspot: null, amplemarket: "sets" }, cadence: "Daily", decides: "Timing score" },
      { name: "radar_priority", label: "Priority", roles: { radar: "sets", hubspot: "reads", amplemarket: null }, cadence: "Weekly", decides: "Rank on the Monday list" },
      { name: "radar_top_signal", label: "Top signal", roles: { radar: "sets", hubspot: "reads", amplemarket: "reads" }, cadence: "Weekly", decides: "The reason in the first line of the sequence" },
    ],
  },
  {
    label: "Re-contact",
    rows: [
      { name: "in_active_sequence", label: "In a sequence", roles: { radar: "reads", hubspot: null, amplemarket: "sets" }, cadence: "Weekly", decides: "Never two sequences at once", gate: 3 },
      { name: "notes_last_contacted", label: "Last contacted", roles: { radar: "reads", hubspot: "sets", amplemarket: null }, cadence: "Live", decides: "30-day hard floor", gate: 4 },
      { name: "radar_reengage_on", label: "Re-engage on", roles: { radar: "reads", hubspot: "sets", amplemarket: null }, cadence: "When a rep sets it", decides: "Rep's date. Nothing overrides it", gate: 5 },
      { name: "radar_cooldown_until", label: "Cooldown until", roles: { radar: "sets", hubspot: "reads", amplemarket: null }, cadence: "Sequence end", decides: "Earliest next contact", gate: 6 },
      { name: "radar_attempts_12m", label: "Attempts in 12 months", roles: { radar: "sets", hubspot: "reads", amplemarket: null }, cadence: "Sequence end", decides: "Max 3 a year", gate: 7 },
      { name: "radar_last_signal_used", label: "Last angle used", roles: { radar: "sets", hubspot: "reads", amplemarket: null }, cadence: "Sequence end", decides: "Next attempt needs a new one", gate: 8 },
      { name: "exclusion list", label: "Person opted out", roles: { radar: null, hubspot: "sets", amplemarket: "sets" }, cadence: "Live", decides: "That person never again. Not in Radar" },
    ],
  },
];

export type SignalStatus = "on" | "first" | "next" | "upgraded";

export type SignalRow = { name: string; fires: string; why: string; status: SignalStatus; note?: string };

export const SIGNAL_STATUS_LABEL: Record<SignalStatus, string> = {
  on: "Keep on",
  upgraded: "Upgraded by Radar",
  first: "First to go live",
  next: "Next",
};

export const AMPLEMARKET_SIGNALS: SignalRow[] = [
  { name: "Job openings", fires: "New NL roles we relocate for: engineers, developers, data, scientists", why: "Hiring now is the strongest timing signal", status: "on", note: "Watches the Radar base list" },
  { name: "Headcount growth", fires: "Team growing over 6 months, Netherlands", why: "Growth means more hires, often from abroad", status: "on", note: "Watches the Radar base list" },
  { name: "News and events", fires: "Expansion, new office, awards, acquisitions", why: "A change at the company is a reason to write", status: "on", note: "Watches the Radar base list" },
  { name: "Funding", fires: "New funding round", why: "Fresh money turns into hiring plans", status: "on", note: "Watches the Radar base list" },
  { name: "Recent job changes", fires: "New HR, People, Talent or Mobility lead", why: "A new HR lead reviews suppliers in the first 90 days", status: "on", note: "Watches the Radar base list" },
  { name: "Past customer and prospect job changes", fires: "A contact from HubSpot moves to a new company", why: "A champion brings Settly to the new employer", status: "on", note: "Runs on HubSpot data" },
  { name: "Closed lost reactivation", fires: "A lost deal in HubSpot after a fixed time", why: "Second chance on deals we already worked", status: "upgraded", note: "Radar’s Re-engage adds the wait per loss reason, nurture deals and stalled open deals" },
];

export const AMPLEMARKET_OFF = "Turned off: followers of our page, profile visits, posts by competitors and thought leaders, G2 reviews, Slack. Too broad for Settly’s market.";

export const RADAR_SIGNALS: SignalRow[] = [
  { name: "Re-engage deal", fires: "Lost, nurture or stalled open deal whose wait has passed (6 months for timing, 9 for price, a contract year for vendor)", why: "Kaleido and Polarsteps, €105k", status: "next", note: "Largest pool of the five: our own lost and nurture deals" },
  { name: "Not a sponsor yet", fires: "Dutch company hiring roles we relocate for, not on the IND register", why: "EUCLYD and Orion, €120k", status: "next", note: "Needs the job ads of small companies read first" },
  { name: "New Dutch entity", fires: "Foreign company opens a Dutch office or B.V. (NFIA, InnovationQuarter, Brainport)", why: "CCE, Nourish and Boundless, €70k", status: "next" },
  { name: "New recognised sponsor", fires: "New on the IND register since last month’s version", why: "Their first highly skilled migrants are about to start", status: "first", note: "104 new in the November register; checked monthly" },
  { name: "Fast hiring, small team", fires: "Under 100 staff with several open NL roles we relocate for", why: "5 of 12 wins had under 55 staff", status: "next" },
];

export type RunStep = {
  when: string;
  title: string;
  does: string;
  systems: Sys[];
  out: string;
  topUp?: boolean;
};

export const WEEKLY_RUN: RunStep[] = [
  {
    when: "Sun 22:00",
    title: "Collect what changed",
    does: "New IND sponsors (monthly), new NL job ads, HubSpot deals and last activity, new Dutch offices from NFIA, InnovationQuarter and Brainport.",
    systems: ["web", "hubspot", "amplemarket"],
    out: "Fresh signals per company",
  },
  {
    when: "Sun 22:30",
    title: "Score and gate",
    does: "Fit × timing for every company. Out: customers, open deals a rep owns, anything sent in the last 90 days.",
    systems: ["radar"],
    out: "This week’s ranked list",
  },
  {
    when: "Sun 23:00",
    title: "Route to one Settly agent each",
    does: "Each company goes to the agent of its strongest signal, max 15 per agent. Radar posts it to that agent’s Duo endpoint.",
    systems: ["radar", "amplemarket"],
    out: "Up to 75 signals in Duo",
  },
  {
    when: "Sun 23:15",
    title: "Top up to the weekly target",
    does: "Count what went out against 30 new companies for the team. Short? Send the best-fit companies without a signal yet to “Settly · Best fit”.",
    systems: ["radar", "amplemarket"],
    out: "Every rep starts Monday full",
    topUp: true,
  },
  {
    when: "Mon to Fri",
    title: "Duo drafts, reps send",
    does: "Duo picks the HR contact and drafts the message; the rep approves and sends. A reply or a booked meeting goes to HubSpot, the rest stays in Amplemarket.",
    systems: ["amplemarket", "hubspot"],
    out: "Meetings booked",
  },
  {
    when: "Next Sun",
    title: "Learn from the week",
    does: "Replies and meetings per agent come back into Radar. Signals that book meetings get more room; the rest get less.",
    systems: ["hubspot", "radar"],
    out: "Better rules next week",
  },
];

export const ALWAYS_ON =
  "Running all week alongside: Duo’s own agents (job openings, headcount growth, news, funding, new HR lead) watch the Radar base list. Refresh that list once a month by uploading the new CSV.";

export const RUNS_ON: { part: string; now: string; vercel: string }[] = [
  { part: "Trigger", now: "You click Check IND and Send on /radar", vercel: "Vercel Schedule, Sundays 22:00 Europe/Amsterdam, calls /api/cron/weekly with a secret" },
  { part: "Steps", now: "Python scripts on this laptop", vercel: "One route per step (collect, score, route, top up) chained by Vercel Workflows, so no step hits the 5-minute function limit" },
  { part: "Data", now: "CSV and JSON files in data/, not in git", vercel: "Supabase tables: companies, signals, sends, outcomes. Company-level only" },
  { part: "Keys", now: ".env in the project root", vercel: "Vercel environment variables: Amplemarket, HubSpot, Firecrawl, the Duo endpoints, the cron secret" },
  { part: "Dashboard", now: "localhost:3007", vercel: "Same app on Vercel, behind a login, because it shows deal data" },
];
