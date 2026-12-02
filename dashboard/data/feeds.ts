import type { Kind } from "@/data/sources";

export type Cadence = "yearly" | "quarterly" | "monthly" | "weekly" | "daily";
export type StageKey = "tam" | "sam" | "timing" | "som";
export type Evidence = "measured" | "docs" | "assumption" | "open" | "blocked";
export type Detector = "build" | "amplemarket" | "own" | "download";

export const CADENCES: { key: Cadence; short: string }[] = [
  { key: "yearly", short: "Year" },
  { key: "quarterly", short: "Qtr" },
  { key: "monthly", short: "Month" },
  { key: "weekly", short: "Week" },
  { key: "daily", short: "Day" },
];

export const STAGES: {
  key: StageKey;
  label: string;
  question: string;
  rule: string;
  check: Cadence;
  result: string;
}[] = [
  {
    key: "tam",
    label: "Size the market",
    question: "How big can it get?",
    rule: "Totals only. No company names, so nothing here can be contacted.",
    check: "yearly",
    result: "11.7k–16k companies",
  },
  {
    key: "sam",
    label: "Build the list",
    question: "Which companies fit?",
    rule: "HQ in NL, 51+ FTE, hires internationals. Joined on KvK number or domain.",
    check: "monthly",
    result: "1,000–1,650 companies",
  },
  {
    key: "timing",
    label: "Time it",
    question: "Who is ready now?",
    rule: "A recent signal, weighted down as it ages. Fit × timing gives the rank.",
    check: "weekly",
    result: "Ranked list",
  },
  {
    key: "som",
    label: "Monday list",
    question: "Who do we contact this week?",
    rule: "What two reps can work: 200 prospected a week. Clients and anyone contacted in the last 120 days drop out.",
    check: "weekly",
    result: "30 new a week",
  },
];

export type Feed = {
  id: string;
  name: string;
  owner: string;
  kind: Kind | "web";
  stage: Exclude<StageKey, "som">;
  role: string;
  signals: string[];
  detector: Detector;
  updates: Cadence;
  updatesNote: string;
  check: Cadence | null;
  evidence: Evidence;
  evidenceNote: string;
  url?: string;
};

export const FEEDS: Feed[] = [
  {
    id: "cbs",
    name: "CBS StatLine",
    owner: "CBS",
    kind: "official",
    stage: "tam",
    role: "Company counts by size class and sector. Sector growth sets the S21 weighting.",
    signals: ["S21"],
    detector: "download",
    updates: "quarterly",
    updatesNote: "Quarterly to yearly",
    check: "yearly",
    evidence: "docs",
    evidenceNote: "Open data, free",
    url: "https://opendata.cbs.nl/statline/",
  },
  {
    id: "ruling",
    name: "30% ruling figures",
    owner: "Ministry of Finance / Belastingdienst",
    kind: "official",
    stage: "tam",
    role: "Skilled international hires per year. Counts people, not employers.",
    signals: [],
    detector: "download",
    updates: "yearly",
    updatesNote: "Yearly reports",
    check: "yearly",
    evidence: "docs",
    evidenceNote: "Latest series: 2022",
    url: "https://zoek.officielebekendmakingen.nl/blg-1150158.pdf",
  },
  {
    id: "nfia-year",
    name: "NFIA yearly results",
    owner: "NFIA / Invest in Holland",
    kind: "official",
    stage: "tam",
    role: "Foreign companies entering NL: 180 assisted projects in 2025.",
    signals: [],
    detector: "download",
    updates: "yearly",
    updatesNote: "Yearly, in February",
    check: "yearly",
    evidence: "docs",
    evidenceNote: "Published Feb 2026",
    url: "https://www.rijksoverheid.nl/actueel/nieuws/2026/02/12/aandeel-rd-binnen-buitenlandse-investeringen-neemt-toe-in-2025",
  },
  {
    id: "ind",
    name: "IND sponsor register",
    owner: "IND",
    kind: "official",
    stage: "sam",
    role: "Who may sponsor non-EU hires, with KvK number. Companies new since last month are S01.",
    signals: ["S01"],
    detector: "build",
    updates: "monthly",
    updatesNote: "Monthly, last on 3 Nov 2026",
    check: "monthly",
    evidence: "measured",
    evidenceNote: "One page, 974 KB, 13,089 rows. No crawl tool needed",
    url: "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid",
  },
  {
    id: "kvk",
    name: "KvK Handelsregister",
    owner: "KvK",
    kind: "official",
    stage: "sam",
    role: "HQ in NL, sector code and legal form for every KvK number.",
    signals: [],
    detector: "download",
    updates: "daily",
    updatesNote: "Continuous",
    check: "monthly",
    evidence: "assumption",
    evidenceNote: "Paid per lookup. Price and terms not checked",
    url: "https://developers.kvk.nl/",
  },
  {
    id: "amp-db",
    name: "Amplemarket company database",
    owner: "Amplemarket",
    kind: "commercial",
    stage: "sam",
    role: "Headcount, growth and domain. 10,195 NL companies with 51+ employees.",
    signals: [],
    detector: "amplemarket",
    updates: "daily",
    updatesNote: "Continuous, method not published",
    check: "monthly",
    evidence: "measured",
    evidenceNote: "Counted 25 Nov 2026",
    url: "https://docs.amplemarket.com/",
  },
  {
    id: "hubspot",
    name: "HubSpot",
    owner: "Settly sales",
    kind: "internal",
    stage: "sam",
    role: "Clients, owners and history. Removes clients, adds events, referrals and season.",
    signals: ["S11", "S12", "S22"],
    detector: "own",
    updates: "daily",
    updatesNote: "Continuous, older than 6–8 months unreliable",
    check: "weekly",
    evidence: "measured",
    evidenceNote: "2,399 companies reviewed by sales",
  },
  {
    id: "careers",
    name: "Company career pages",
    owner: "Each company, often via Recruitee, Greenhouse or Personio",
    kind: "web",
    stage: "timing",
    role: "Ad text: visa or relocation, hiring in BE/ES/IT, graduate and rotation programmes.",
    signals: ["S02", "S14", "S15", "S19"],
    detector: "build",
    updates: "daily",
    updatesNote: "When a job is posted",
    check: "weekly",
    evidence: "measured",
    evidenceNote: "20 of 20 load. Visa wording only in the ads: ~11k–16k credits a month for the full list",
  },
  {
    id: "nfia-news",
    name: "NFIA and regional agency news",
    owner: "NFIA, regional investment agencies",
    kind: "official",
    stage: "timing",
    role: "Named foreign companies opening or growing a Dutch entity.",
    signals: ["S06"],
    detector: "build",
    updates: "weekly",
    updatesNote: "As it happens",
    check: "weekly",
    evidence: "measured",
    evidenceNote: "3 of 4 agency pages load via Firecrawl. ~16 credits a month",
    url: "https://investinholland.com/news/",
  },
  {
    id: "duo",
    name: "Amplemarket Duo signals",
    owner: "Amplemarket",
    kind: "commercial",
    stage: "timing",
    role: "Open roles, headcount growth, funding, job changes, competitors, M&A, launches.",
    signals: ["S03", "S04", "S05", "S07", "S08", "S09", "S13", "S18"],
    detector: "amplemarket",
    updates: "daily",
    updatesNote: "Scanned daily",
    check: "daily",
    evidence: "open",
    evidenceNote: "Bought, but not seen firing in our workspace yet",
    url: "https://www.amplemarket.com/duo",
  },
  {
    id: "web",
    name: "Settly website visits",
    owner: "Settly",
    kind: "internal",
    stage: "timing",
    role: "Visits to pricing, customers and get-started pages.",
    signals: ["S10"],
    detector: "own",
    updates: "daily",
    updatesNote: "Live",
    check: "daily",
    evidence: "assumption",
    evidenceNote: "Company-level tracking setup not checked",
  },
  {
    id: "linkedin",
    name: "LinkedIn Jobs",
    owner: "LinkedIn",
    kind: "commercial",
    stage: "timing",
    role: "Job ads. Amplemarket already brings the titles, not the ad text.",
    signals: ["S02", "S03"],
    detector: "amplemarket",
    updates: "daily",
    updatesNote: "Live",
    check: null,
    evidence: "blocked",
    evidenceNote: "Firecrawl refuses the site (tested 26 Nov)",
    url: "https://www.linkedin.com/jobs/",
  },
];

export const SIGNAL_NAMES: Record<string, string> = {
  S01: "Newly added to IND sponsor register",
  S02: "Job ads mentioning visa sponsorship or relocation",
  S03: "5 or more open roles in NL",
  S04: "NL headcount up 10% or more in 6 months",
  S05: "Funding round of €10m or more",
  S06: "Foreign company opening or growing a Dutch entity",
  S07: "New TA, HR ops or Mobility lead hired",
  S08: "HR contact at a customer moves company",
  S09: "Uses or is unhappy with a competitor",
  S10: "Visited pricing, customers or get-started pages",
  S11: "Attended Settly event or webinar",
  S12: "Referral from a partner",
  S13: "Acquisition or merger",
  S14: "Hiring in BE, ES or IT",
  S15: "Intern or graduate programme for internationals",
  S16: "IND sponsorship application pending",
  S17: "Revenue growth",
  S18: "New product or market launch",
  S19: "Rotation programme",
  S20: "High attrition",
  S21: "Sector growing or high turnover",
  S22: "Before a hiring peak",
};

export const NOT_TRACKED: { id: string; why: string }[] = [
  { id: "S16", why: "not public" },
  { id: "S17", why: "annual accounts arrive 12+ months late" },
  { id: "S20", why: "no reliable source, only a proxy" },
];

export const DETECTOR_LABEL: Record<Detector, string> = {
  build: "We build",
  amplemarket: "Amplemarket",
  own: "Own data",
  download: "Public download",
};

export const EVIDENCE_LABEL: Record<Evidence, string> = {
  measured: "Measured",
  docs: "Provider docs",
  assumption: "Assumption",
  open: "Test open",
  blocked: "Blocked",
};
