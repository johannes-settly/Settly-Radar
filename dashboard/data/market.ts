export type SourceKey = "slide" | "amplemarket" | "estimate";
export type LayerKey = "tam" | "sam" | "som";

export type Value = {
  value: number;
  low?: number;
  high?: number;
  unit: "companies" | "hires";
  definition: string;
};

export const UPDATED = "25 Nov 2026";

export const SOURCES: { key: SourceKey; label: string; short: string }[] = [
  { key: "slide", label: "Sales slide", short: "Sales slide" },
  { key: "amplemarket", label: "Amplemarket", short: "Amplemarket" },
  { key: "estimate", label: "Independent estimate", short: "Estimate" },
];

export const LAYERS: { key: LayerKey; question: string; values: Partial<Record<SourceKey, Value>> }[] = [
  {
    key: "tam",
    question: "Everyone who could need us",
    values: {
      slide: {
        value: 19_000,
        unit: "hires",
        definition: "Skilled international hires moving to NL each year (30% ruling arrivals). Counts people, not companies.",
      },
      amplemarket: {
        value: 10_195,
        unit: "companies",
        definition: "Companies tagged with an NL headquarters and 51+ employees. No signal for international hiring.",
      },
      estimate: {
        value: 13_100,
        low: 11_700,
        high: 16_000,
        unit: "companies",
        definition: "IND recognised sponsors (13,089 on 3 Nov 2026), up to ~16k with EU-only hirers at 50+ FTE. In hires: ~31k skilled internationals a year.",
      },
    },
  },
  {
    key: "sam",
    question: "Companies we can serve",
    values: {
      slide: {
        value: 1_400,
        unit: "companies",
        definition: "Hiring 5+ internationals a year (~1,200), plus ~200 companies new to NL each year.",
      },
      amplemarket: {
        value: 861,
        unit: "companies",
        definition: "NL HQ, 51+ employees, headcount up 10%+ in 12 months. A growth proxy, not an internationals filter.",
      },
      estimate: {
        value: 1_250,
        low: 1_000,
        high: 1_650,
        unit: "companies",
        definition: "Modelled repeat hirers (5+ internationals a year) from the sponsor hiring spread, plus ~130 new foreign entrants a year.",
      },
    },
  },
  {
    key: "som",
    question: "Best-fit companies we will approach",
    values: {
      slide: {
        value: 450,
        unit: "companies",
        definition: "Best-fit companies for 2027, incl. ~100 new to NL. Plan: win 21 (~5%).",
      },
      amplemarket: {
        value: 384,
        unit: "companies",
        definition: "NL HQ, 51 to 1,000 employees, growing 10%+ and hiring. Before removing existing clients and excluded industries.",
      },
      estimate: {
        value: 440,
        low: 350,
        high: 550,
        unit: "companies",
        definition: "SAM with NL HQ and NL decision-making (35 to 50%), minus staffing firms, universities and current clients.",
      },
    },
  },
];

export const WEEKLY_RATES = [
  { key: "added", label: "30 new / week", perWeek: 30, note: "Target for new companies added to outreach." },
  { key: "prospected", label: "200 prospected / week", perWeek: 200, note: "Target for companies prospected (researched) per week." },
] as const;

export const RUNWAY_ROWS: { id: string; label: string; count: number; source: SourceKey }[] = [
  { id: "amp-som", label: "Amplemarket SOM proxy", count: 384, source: "amplemarket" },
  { id: "est-som", label: "Estimated SOM", count: 440, source: "estimate" },
  { id: "slide-som", label: "Slide SOM", count: 450, source: "slide" },
  { id: "amp-sam", label: "Amplemarket SAM proxy", count: 861, source: "amplemarket" },
  { id: "est-sam", label: "Estimated SAM", count: 1_250, source: "estimate" },
  { id: "slide-sam", label: "Slide SAM", count: 1_400, source: "slide" },
  { id: "est-tam", label: "Estimated TAM (IND sponsors)", count: 13_100, source: "estimate" },
];

export const AMP_FUNNEL = [
  { id: "q1", count: 302_995, label: "All NL companies", filter: "Location: Netherlands" },
  { id: "q2", count: 40_640, label: "11+ employees", filter: "Drops 1 to 10 FTE" },
  { id: "q3", count: 10_195, label: "51+ employees", filter: "7,185 of these are 51 to 200 FTE" },
  { id: "q7", count: 861, label: "Growing 10%+", filter: "Headcount growth over 12 months" },
  { id: "q9", count: 384, label: "Growing and hiring", filter: "51 to 1,000 FTE, growing, open roles" },
];

export const AMP_GAPS = [
  { title: "HQ vs office", body: "Location is a single tag. Foreign groups with a Dutch entity (IKEA in Delft, for example) count as NL." },
  { title: "Decision-making in NL", body: "No field for where hiring decisions are made, which is part of Settly's ICP." },
  { title: "International hiring", body: "No filter for internationals, IND sponsor status or 30% ruling use. This is the core ICP signal." },
  { title: "Multinational flag and industry exclusions", body: "The auto-generated persona uses both, but company search does not expose them." },
];

export const BOTTOM_LINE: { head: string; body: string }[] = [
  {
    head: "SOM holds up: 384 to 450 companies.",
    body: "Three independent routes land within 20% of each other. The slide's ~450 is a defensible working number.",
  },
  {
    head: "The slide's TAM is a 2016 number.",
    body: "19,254 was the 30% ruling inflow in 2016. 2022 was 46,042; today is likely ~31k after the non-EU drop. It also counts hires, not companies.",
  },
  {
    head: "SOM runs out before H1 ends.",
    body: "At 30 new companies a week, 450 companies last ~15 weeks. The plan needs re-contact timing or a wider SAM, not just more leads.",
  },
  {
    head: "Amplemarket sizes, but can't qualify.",
    body: "It has no signal for international hiring. Matching the IND sponsor register (13,089 companies) to Amplemarket and HubSpot is where Settly's edge is.",
  },
];

export const OPEN_QUESTIONS: string[] = [
  "Do we size TAM in companies (~13k IND sponsors) or in hires (~31k a year)? Pick one unit and stick to it on every slide.",
  "Is 5+ internationals a year the right SAM cut? Check how many hires a year our ~35 current clients actually make (HubSpot).",
  "Do Dutch entities of foreign groups count when HR decisions sit in NL? This is the biggest swing factor in the SOM.",
  "Are staffing firms (~7% of kennismigranten) and universities in or out of scope?",
  "With ~450 SOM companies and 30 new a week, what is the re-contact cadence? Timing signals matter more than new names.",
  "Can we match the IND register by KvK number against Amplemarket and HubSpot to measure real coverage (vs Sales Navigator's ~20%)?",
];

export const SOURCE_LIST: { label: string; url?: string }[] = [
  { label: "Sales slide \"A large market with room to grow\" (internal)" },
  { label: "Amplemarket company search via MCP, 25 Nov 2026 (exact totals, company-level only)" },
  { label: "SEO Economisch Onderzoek, \"Kunde, kosten en keuzes\", evaluation of the 30% ruling (June 2024), table 3.7 and 3.4", url: "https://zoek.officielebekendmakingen.nl/blg-1150158.pdf" },
  { label: "Answer to parliamentary questions on the 30% ruling, Aanhangsel 2024-2025 nr. 1773 (28 Mar 2025)", url: "https://berthub.eu/tkconv/getraw/2025D13726" },
  { label: "IND public register of recognised sponsors, labour (13,089 rows, 3 Nov 2026)", url: "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid" },
  { label: "IND annual figures 2025 (Kennis & Talent)", url: "https://ind.nl/nl/documenten/02-2026/ind-jaarcijfers-2025.pdf" },
  { label: "Eerste Kamer, appendix on recognised sponsor requirements (July 2025)", url: "https://eerstekamer.nl/9370000/1/j4nvgs5kjg27kof_j9vvkfvj6b325az/vmp3lh7fd7zv" },
  { label: "CBS StatLine 84809NED, non-EU immigration by motive", url: "https://opendata.cbs.nl/#/CBS/nl/dataset/84809NED/table" },
  { label: "CBS StatLine 86281NED, companies by size class (2026 Q4)", url: "https://opendata.cbs.nl/#/CBS/nl/dataset/86281NED/table" },
  { label: "NFIA / Invest in Holland results 2025 (180 projects)", url: "https://www.rijksoverheid.nl/actueel/nieuws/2026/02/12/aandeel-rd-binnen-buitenlandse-investeringen-neemt-toe-in-2025" },
];
