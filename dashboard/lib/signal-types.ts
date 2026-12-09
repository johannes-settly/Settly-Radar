import type { SignalTypeRow } from "./types.ts";

const IND_URL = "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid";

export const SIGNAL_TYPES: SignalTypeRow[] = [
  {
    code: "S01", kind: "new_sponsor", name: "New on the IND sponsor register", grp: "sponsor", tool: "Custom scrape", frequency: "Weekly", strength: 0.7, half_life_days: 60, persona: "HR / Global Mobility", live: true,
    source: "IND public register (labour), updated monthly", source_url: IND_URL,
    method: "Compares the KvK numbers on the register with the previous version. A number that was not there before is a new recognised sponsor: the first highly skilled migrants usually start soon after.",
    duo_agent: "Settly · New recognised sponsor", weekly_cap: 15, settings: { max_age_days: 180 },
  },
  {
    code: "S02", kind: "visa_ad", name: "NL job ad mentions visa or relocation", grp: "hiring", tool: "Custom scrape", frequency: "Weekly", strength: 1.0, half_life_days: 45, persona: "Talent Acquisition", live: true,
    source: "NL job ads from the Amplemarket job search, ad text read for a sample",
    method: "Looks for the keywords in the ad text. Sentences that rule it out (no sponsorship, must already hold a permit) do not count and become the local-hires-only rule instead.",
    duo_agent: null, weekly_cap: null,
    settings: { keywords: ["visa", "sponsor", "relocat", "30% ruling", "30%-ruling", "30% tax", "kennismigrant", "highly skilled migrant", "work permit"] },
  },
  {
    code: "S02A", kind: "english_ad", name: "English-language NL job ad", grp: "hiring", tool: "Custom scrape", frequency: "Weekly", strength: 0.2, half_life_days: 30, persona: "Talent Acquisition", live: true,
    source: "NL job ads from the Amplemarket job search",
    method: "An NL role advertised in English hints that the team hires from abroad. Weak on its own; only counts when no visa wording was found.",
    duo_agent: null, weekly_cap: null, settings: {},
  },
  {
    code: "S03", kind: "hiring", name: "Hiring NL roles we often relocate for", grp: "hiring", tool: "Custom scrape", frequency: "Weekly", strength: 0.6, half_life_days: 30, persona: "Talent Acquisition", live: true,
    source: "Amplemarket job search: open NL roles by title",
    method: "Counts open NL roles in titles Settly often relocates for (engineers, data, scientists, specialists). Each role adds weight, more for small teams, up to the cap.",
    duo_agent: "Settly · Fast hiring, small team", weekly_cap: 15, settings: { per_role: 0.12, per_role_small: 0.24, small_below: 100 },
  },
  { code: "S04", kind: null, name: "NL headcount up 10% or more in 6 months", grp: "growth", tool: "Amplemarket", frequency: "Weekly", strength: 0.4, half_life_days: 60, persona: "HR", live: false, source: "Amplemarket company data", method: "Duo's native Headcount growth agent, filtered to the Radar base list.", duo_agent: "Headcount growth" },
  { code: "S05", kind: null, name: "Funding round of €10m or more", grp: "growth", tool: "Amplemarket", frequency: "Daily", strength: 0.5, half_life_days: 60, persona: "HR / Finance", live: false, source: "Amplemarket news and funding data", method: "Duo's native Funding agent, filtered to the Radar base list.", duo_agent: "Funding" },
  {
    code: "S06", kind: "foreign_entrant", name: "Foreign company opening a Dutch entity", grp: "sponsor", tool: "Custom scrape", frequency: "Weekly", strength: 0.6, half_life_days: 60, persona: "HR / Country lead", live: true,
    source: "NFIA, InnovationQuarter and Brainport news pages (Firecrawl)", source_url: "https://investinholland.com/news/",
    method: "Reads the agencies' news for foreign companies announcing a Dutch office or B.V. Their first hires and transfers to NL are coming.",
    duo_agent: "Settly · New Dutch entity", weekly_cap: 15, settings: {},
  },
  { code: "S07", kind: null, name: "New TA, HR ops or Mobility lead hired", grp: "people", tool: "Amplemarket", frequency: "Daily", strength: 0.5, half_life_days: 45, persona: "New lead", live: false, source: "Amplemarket people data", method: "Duo's native Recent job changes agent with HR, People, TA and Global Mobility personas.", duo_agent: "Recent job changes" },
  { code: "S08", kind: null, name: "HR contact at a customer moves company", grp: "people", tool: "Amplemarket", frequency: "Daily", strength: 0.7, half_life_days: 60, persona: "Former customer contact", live: false, source: "Amplemarket people data + HubSpot contacts", method: "Duo's native Past customer job changes agent, on HubSpot data.", duo_agent: "Past customer job changes" },
  { code: "S09", kind: null, name: "Uses or is unhappy with a competitor", grp: "intent", tool: "Amplemarket", frequency: "Weekly", strength: 0.5, half_life_days: 45, persona: "HR", live: false, source: "Amplemarket social signals", method: "Duo's native competitor post agent. Noisy so far; keep off until filtered.", duo_agent: "Posts from competitors" },
  { code: "S10", kind: null, name: "Visited pricing, customers or get-started pages", grp: "intent", tool: "Amplemarket", frequency: "Real time", strength: 0.7, half_life_days: 14, persona: "HR", live: false, source: "Amplemarket website tracking", method: "Duo's native High-intent website visits agent.", duo_agent: "Website visits" },
  { code: "S11", kind: null, name: "Attended a Settly event or webinar", grp: "intent", tool: "HubSpot", frequency: "Per event", strength: 0.6, half_life_days: 30, persona: "Attendee", live: false, source: "HubSpot event and webinar lists", method: "Not built. Would read attendee lists per event from HubSpot." },
  { code: "S12", kind: null, name: "Referral from a partner", grp: "intent", tool: "HubSpot", frequency: "Ad hoc", strength: 0.9, half_life_days: 30, persona: "Referred contact", live: false, source: "HubSpot deal source field", method: "Not built. Would read partner-referred deals from HubSpot." },
  { code: "S13", kind: null, name: "Acquisition or merger", grp: "growth", tool: "Amplemarket", frequency: "Weekly", strength: 0.4, half_life_days: 90, persona: "HR / Global Mobility", live: false, source: "Amplemarket news data", method: "Duo's native News and events agent, filtered to the Radar base list.", duo_agent: "News and events" },
  { code: "S14", kind: null, name: "Hiring in a second country Settly serves", grp: "hiring", tool: "Amplemarket", frequency: "Weekly", strength: 0.3, half_life_days: 30, persona: "Talent Acquisition", live: false, source: "Amplemarket job openings", method: "Duo's native Job openings agent with a second-country location.", duo_agent: "Job openings" },
  {
    code: "S15", kind: "intern_programme", name: "Intern or graduate programme for internationals", grp: "hiring", tool: "Custom scrape", frequency: "Weekly", strength: 0.5, half_life_days: 60, persona: "Campus recruiter", live: true,
    source: "Public ATS job boards (Greenhouse, Lever, Recruitee, Teamtailor, Personio) found by web search, and student career fairs (Delft Career Days, Maastricht STEM Career Day)",
    method: "Counts English internship ads in NL per company and reads the start date. Fair companies and programmes seen before count as a yearly intake. The signal is on, at full strength, from the open lead time to the close lead time before the next intake, and off outside that window.",
    duo_agent: "Settly · Intern programme", weekly_cap: 15,
    settings: { min_openings: 2, lead_months_open: 7, lead_months_close: 2, fair_intake_month: 9, intakes: ["2", "6", "9"] },
  },
  {
    code: "S16", kind: "pre_sponsor", name: "Hires abroad, not a sponsor yet", grp: "sponsor", tool: "Database rule", frequency: "Weekly", strength: 0.4, half_life_days: 60, persona: "HR", live: true,
    source: "Job search companies checked against the IND register",
    method: "Hires NL roles we relocate for but is not on the IND register, so it will need recognition. Full weight when its ads were read; a quarter when the register match is only a guess.",
    duo_agent: "Settly · Not a sponsor yet", weekly_cap: 15, settings: {},
  },
  { code: "S17", kind: null, name: "Revenue growth", grp: "growth", tool: "Custom scrape", frequency: "Monthly", strength: 0.3, half_life_days: 120, persona: "HR / Finance", live: false, source: "KvK annual accounts", method: "Not built. Proposed to drop from scoring." },
  { code: "S18", kind: null, name: "New product or market launch", grp: "growth", tool: "Amplemarket", frequency: "Weekly", strength: 0.3, half_life_days: 60, persona: "HR", live: false, source: "Amplemarket news data", method: "Duo's native News and events agent.", duo_agent: "News and events" },
  { code: "S19", kind: null, name: "Rotation programme", grp: "hiring", tool: "Custom scrape", frequency: "Weekly", strength: 0.4, half_life_days: 60, persona: "Campus recruiter", live: false, source: "Career pages", method: "Not built." },
  { code: "S20", kind: null, name: "High attrition", grp: "rule", tool: "Database rule", frequency: "Monthly", strength: 0.3, half_life_days: 90, persona: "HR", live: false, source: "Headcount history", method: "Not built. Proposed to drop from scoring." },
  { code: "S21", kind: null, name: "Sector growing or high turnover", grp: "rule", tool: "Database rule", frequency: "Quarterly", strength: 0.2, half_life_days: 180, persona: null, live: false, source: "CBS sector statistics", method: "Not built. Proposed as a weighting, not a signal." },
  { code: "S22", kind: null, name: "Before a hiring peak", grp: "rule", tool: "Database rule", frequency: "Yearly", strength: 0.3, half_life_days: 60, persona: null, live: false, source: "Past hiring dates per company", method: "Not built. Proposed as a weighting (e.g. internships: reach out in May)." },
  {
    code: "R01", kind: "reengage_due", name: "HubSpot deal due for a new attempt", grp: "reengage", tool: "HubSpot", frequency: "Weekly", strength: 0.6, half_life_days: 120, persona: "Previous contact", live: true,
    source: "HubSpot deals that are lost or in nurture",
    method: "A lost or nurture deal whose waiting time has passed. The wait depends on the loss reason: a contract year after 'chose another vendor', 9 months after price, 6 months after timing.",
    duo_agent: "Settly · Re-engage deal", weekly_cap: 10, settings: {},
  },
  {
    code: "R02", kind: "stalled_deal", name: "Open deal gone quiet", grp: "reengage", tool: "HubSpot", frequency: "Weekly", strength: 0.7, half_life_days: 120, persona: "Deal owner", live: true,
    source: "HubSpot open deals",
    method: "An open deal with no logged touch for the number of idle days.",
    duo_agent: "Settly · Re-engage deal", weekly_cap: 10, settings: { idle_days: 60 },
  },
  {
    code: "X01", kind: "no_sponsor", name: "Job ad rules out visa sponsorship", grp: "rule", tool: "Custom scrape", frequency: "Weekly", strength: 0, half_life_days: 45, persona: null, live: true,
    source: "NL job ads (same read as the visa ad signal)",
    method: "The ad says local hires only or no sponsorship. Not a reason to reach out: it blocks the not-a-sponsor-yet signal and drops the company from the week.",
    duo_agent: null, weekly_cap: null, settings: {},
  },
  { code: "D01", kind: "duo_news", name: "Company in the news (Duo)", grp: "growth", tool: "Amplemarket", frequency: "Daily", strength: 0.2, half_life_days: 30, persona: "HR", live: true, source: "Amplemarket Duo: News and events", method: "Duo flagged the company for recent news and a rep started a sequence.", duo_agent: "News and events" },
  { code: "D02", kind: "duo_funding", name: "Raised funding (Duo)", grp: "growth", tool: "Amplemarket", frequency: "Daily", strength: 0.4, half_life_days: 60, persona: "HR / Finance", live: true, source: "Amplemarket Duo: Funding", method: "Duo flagged a funding round and a rep started a sequence.", duo_agent: "Funding" },
  { code: "D03", kind: "duo_follow", name: "Follows Settly on LinkedIn (Duo)", grp: "intent", tool: "Amplemarket", frequency: "Daily", strength: 0.2, half_life_days: 30, persona: "Follower", live: true, source: "Amplemarket Duo: Followers of your company", method: "A person at the company follows Settly on LinkedIn and a rep started a sequence.", duo_agent: "Followers of your company" },
  { code: "D04", kind: "duo_post", name: "Engaged with a relevant LinkedIn post (Duo)", grp: "intent", tool: "Amplemarket", frequency: "Daily", strength: 0.3, half_life_days: 30, persona: "Engaged person", live: true, source: "Amplemarket Duo: Post engagement", method: "A person at the company engaged with a post on global mobility, Blue Card or a competitor, and a rep started a sequence.", duo_agent: "Post engagement" },
  { code: "D05", kind: "duo_job_change", name: "Customer contact changed jobs (Duo)", grp: "people", tool: "Amplemarket", frequency: "Daily", strength: 0.6, half_life_days: 60, persona: "Former customer contact", live: true, source: "Amplemarket Duo: Past customer job changes", method: "A contact from a customer moved to this company and a rep started a sequence.", duo_agent: "Past customer job changes" },
  { code: "D06", kind: "duo_other", name: "Other Duo signal", grp: "intent", tool: "Amplemarket", frequency: "Daily", strength: 0.2, half_life_days: 30, persona: null, live: true, source: "Amplemarket Duo", method: "A Duo pick whose reason the Radar does not recognise yet.", duo_agent: "Other" },
];

export type SettingField = {
  key: string;
  label: string;
  type: "number" | "list";
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  help?: string;
};

export const SETTING_FIELDS: Record<string, SettingField[]> = {
  new_sponsor: [{ key: "max_age_days", label: "Fresh for", type: "number", step: 1, min: 30, max: 365, unit: "days", help: "How long after the register update a new sponsor still counts." }],
  visa_ad: [{ key: "keywords", label: "Keywords", type: "list", help: "One per line. Matched anywhere in the ad text, case-insensitive." }],
  hiring: [
    { key: "per_role", label: "Weight per role", type: "number", step: 0.01, min: 0, max: 1 },
    { key: "per_role_small", label: "Per role, small team", type: "number", step: 0.01, min: 0, max: 1 },
    { key: "small_below", label: "Small team below", type: "number", step: 1, min: 10, max: 1000, unit: "staff" },
  ],
  stalled_deal: [{ key: "idle_days", label: "Quiet for", type: "number", step: 1, min: 14, max: 365, unit: "days" }],
  intern_programme: [
    { key: "lead_months_open", label: "Reach out from", type: "number", step: 1, min: 1, max: 12, unit: "months before intake", help: "The signal switches on this many months before the internship starts." },
    { key: "lead_months_close", label: "Stop at", type: "number", step: 1, min: 0, max: 6, unit: "months before intake", help: "After this, hiring for the intake is done." },
    { key: "min_openings", label: "Minimum internships", type: "number", step: 1, min: 1, max: 20, help: "Ads per company, or internships listed at a fair." },
    { key: "fair_intake_month", label: "Fair intake month", type: "number", step: 1, min: 1, max: 12, help: "Assumed start month for companies found at a career fair (9 = September)." },
    { key: "intakes", label: "Default intake months", type: "list", help: "One month number per line, used when an ad names no start date." },
    { key: "keywords", label: "Title keywords", type: "list", help: "One per line. A whole word in the job title." },
  ],
};

export const DUO_WEBHOOK_ENV: Record<string, string> = {
  "Settly · New recognised sponsor": "DUO_WEBHOOK_NEW_SPONSOR",
  "Settly · Not a sponsor yet": "DUO_WEBHOOK_NOT_SPONSOR",
  "Settly · New Dutch entity": "DUO_WEBHOOK_NEW_ENTITY",
  "Settly · Fast hiring, small team": "DUO_WEBHOOK_SMALL_FAST",
  "Settly · Re-engage deal": "DUO_WEBHOOK_REENGAGE",
  "Settly · Intern programme": "DUO_WEBHOOK_INTERNS",
};

export const SIGNAL_INPUT: Record<string, string> = {
  new_sponsor: "ind_new",
  visa_ad: "jobs",
  english_ad: "jobs",
  hiring: "jobs",
  no_sponsor: "jobs",
  foreign_entrant: "s06",
  pre_sponsor: "discovery",
  reengage_due: "deals",
  stalled_deal: "deals",
  intern_programme: "interns",
};

export const DESCRIPTIVE_KEYS = ["code", "kind", "name", "grp", "tool", "frequency", "persona", "source", "source_url", "method", "duo_agent"] as const;

export const GROUP_LABEL: Record<SignalTypeRow["grp"], string> = {
  hiring: "Hiring",
  sponsor: "Sponsor register",
  reengage: "Re-engage",
  growth: "Growth",
  people: "People moves",
  intent: "Intent",
  rule: "Scoring rule",
};
