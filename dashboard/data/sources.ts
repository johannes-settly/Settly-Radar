import type { LayerKey, SourceKey } from "@/data/market";

export type Kind = "official" | "commercial" | "internal";
export type Confidence = "stated" | "inferred" | "third-party" | "verified";

export type Dataset = {
  id: string;
  name: string;
  owner: string;
  kind: Kind;
  unit: string;
  freshness: string;
  note: string;
  url?: string;
  usedBy: Partial<Record<SourceKey, LayerKey[]>>;
};

export const KIND_LABEL: Record<Kind, string> = {
  official: "Official NL source",
  commercial: "Commercial database",
  internal: "Settly internal",
};

export const DATASETS: Dataset[] = [
  {
    id: "ruling",
    name: "30% ruling inflow",
    owner: "Belastingdienst / Ministry of Finance (via SEO 2024 evaluation)",
    kind: "official",
    unit: "hires per year",
    freshness: "Slide uses 2016 (19,254). Latest published: 2022 (46,042)",
    note: "Every new employee granted the 30% ruling. Counts people, not employers. The slide and the estimate use different years.",
    url: "https://zoek.officielebekendmakingen.nl/blg-1150158.pdf",
    usedBy: { slide: ["tam"], estimate: ["tam"] },
  },
  {
    id: "kamervragen",
    name: "Parliamentary answers on the 30% ruling",
    owner: "Ministry of Finance, Aanhangsel 2024-2025 nr. 1773",
    kind: "official",
    unit: "hires per year",
    freshness: "March 2025",
    note: "Confirms the yearly inflow series used to scale the TAM to today.",
    url: "https://berthub.eu/tkconv/getraw/2025D13726",
    usedBy: { estimate: ["tam"] },
  },
  {
    id: "ind",
    name: "IND register of recognised sponsors (labour)",
    owner: "IND",
    kind: "official",
    unit: "companies, with KvK number",
    freshness: "Updated monthly (stated on the page). 12,984 (slide, Sep 2026) · 13,089 (3 Nov 2026)",
    note: "Every employer allowed to sponsor non-EU knowledge migrants. Legally required, so close to complete for non-EU hiring. Misses EU-only hirers.",
    url: "https://ind.nl/nl/openbaar-register-erkende-referenten/openbaar-register-arbeid",
    usedBy: { slide: ["sam"], estimate: ["tam"] },
  },
  {
    id: "cbs-size",
    name: "CBS companies by size class (86281NED)",
    owner: "CBS",
    kind: "official",
    unit: "companies",
    freshness: "2026 Q4",
    note: "~16k companies with 50+ staff. Used as the upper bound for the TAM in companies.",
    url: "https://opendata.cbs.nl/#/CBS/nl/dataset/86281NED/table",
    usedBy: { estimate: ["tam"] },
  },
  {
    id: "cbs-km",
    name: "CBS non-EU immigration by motive (84809NED)",
    owner: "CBS",
    kind: "official",
    unit: "people per year",
    freshness: "2025",
    note: "Kennismigranten fell from 26,180 (2022) to 13,905 (2025). Used to scale the 2022 inflow to today.",
    url: "https://opendata.cbs.nl/#/CBS/nl/dataset/84809NED/table",
    usedBy: { estimate: ["tam"] },
  },
  {
    id: "ind-year",
    name: "IND annual figures 2025",
    owner: "IND",
    kind: "official",
    unit: "applications per year",
    freshness: "Feb 2026",
    note: "Kennis & Talent applications 25,870 (2023) → 19,490 (2025). Cross-check on the downward trend.",
    url: "https://ind.nl/nl/documenten/02-2026/ind-jaarcijfers-2025.pdf",
    usedBy: { estimate: ["tam"] },
  },
  {
    id: "ek",
    name: "Hiring spread across sponsors",
    owner: "Eerste Kamer, recognised sponsor requirements (July 2025)",
    kind: "official",
    unit: "share of sponsors",
    freshness: "July 2025",
    note: "Almost half of sponsors bring in one knowledge migrant a year. Basis for the repeat-hirer (5+) model behind the SAM.",
    url: "https://eerstekamer.nl/9370000/1/j4nvgs5kjg27kof_j9vvkfvj6b325az/vmp3lh7fd7zv",
    usedBy: { estimate: ["sam"] },
  },
  {
    id: "nfia",
    name: "Invest in Holland results",
    owner: "NFIA",
    kind: "official",
    unit: "projects per year",
    freshness: "2025 (published Feb 2026)",
    note: "180 assisted projects, ~130 of them new entrants. Feeds the 'new to NL' part of SAM and SOM.",
    url: "https://www.rijksoverheid.nl/actueel/nieuws/2026/02/12/aandeel-rd-binnen-buitenlandse-investeringen-neemt-toe-in-2025",
    usedBy: { slide: ["sam", "som"], estimate: ["sam"] },
  },
  {
    id: "seo-size",
    name: "30% ruling users by employer size",
    owner: "SEO 2024, table 3.4",
    kind: "official",
    unit: "share of users",
    freshness: "2023 data",
    note: "58% of users work at 250+ FTE employers, 20% at 50–250. Supports the FTE cut in SOM.",
    url: "https://zoek.officielebekendmakingen.nl/blg-1150158.pdf",
    usedBy: { estimate: ["som"] },
  },
  {
    id: "hubspot",
    name: "HubSpot review of 2,399 companies",
    owner: "Settly sales",
    kind: "internal",
    unit: "companies",
    freshness: "2026, data older than 6–8 months unreliable",
    note: "Manual fit review of known accounts. Basis for the slide's SOM and the ~35 current clients.",
    usedBy: { slide: ["sam", "som"], estimate: ["som"] },
  },
  {
    id: "amp-profiles",
    name: "Public professional profiles",
    owner: "Amplemarket (LinkedIn-keyed)",
    kind: "commercial",
    unit: "companies and people",
    freshness: "'Regularly refreshed', 70M+ record updates a week",
    note: "Location, size band and industry. Size is self-reported. HQ comes from an 'is_primary' location flag with no published method.",
    url: "https://docs.amplemarket.com/api-reference/searcher/search-companies",
    usedBy: { amplemarket: ["tam", "sam", "som"] },
  },
  {
    id: "amp-growth",
    name: "Headcount growth",
    owner: "Amplemarket (derived from profiles)",
    kind: "commercial",
    unit: "% change over 12 months",
    freshness: "Not disclosed",
    note: "Derived from people listing the company as employer. A growth proxy, not a hiring-internationals signal.",
    usedBy: { amplemarket: ["sam", "som"] },
  },
  {
    id: "amp-jobs",
    name: "Hiring signal (open roles)",
    owner: "Amplemarket Duo, upstream source not disclosed",
    kind: "commercial",
    unit: "companies with open roles",
    freshness: "Signals scanned daily",
    note: "Not a field on the company record. Our count matched 20 generic job titles.",
    url: "https://www.amplemarket.com/duo",
    usedBy: { amplemarket: ["som"] },
  },
];

export const AMP_PROVENANCE: { area: string; what: string; vendor: string; confidence: Confidence }[] = [
  {
    area: "Company records",
    what: "'Solely based on publicly available professional profiles'. Records are keyed on the LinkedIn URL and include LinkedIn followers.",
    vendor: "Not disclosed",
    confidence: "stated",
  },
  {
    area: "Raw source types",
    what: "Public records, company websites and directories, forums, data resellers, Amplemarket's own customers, survey firms, event lists, website and email tracking.",
    vendor: "Not disclosed",
    confidence: "stated",
  },
  {
    area: "Emails and phones",
    what: "Multi-provider waterfall, every contact validated before outreach. Provider mix reviewed monthly. Claims <3% bounce and 96.5% phone accuracy.",
    vendor: "Not disclosed",
    confidence: "stated",
  },
  {
    area: "Signals (Duo)",
    what: "Job changes, hiring, news, funding, G2 reviews, social engagement, website visits, tech adoption, custom CRM signals. Scanned daily.",
    vendor: "Not disclosed",
    confidence: "stated",
  },
  {
    area: "Industry",
    what: "Free-text industry plus US SIC codes. No Dutch SBI codes, no KvK number.",
    vendor: "Not disclosed",
    confidence: "stated",
  },
  {
    area: "Dependency risk",
    what: "Coverage depends on LinkedIn policy and data availability.",
    vendor: "Sacra research",
    confidence: "third-party",
  },
];

export const AMP_STATS = [
  { value: "20M+", label: "companies worldwide" },
  { value: "200M+", label: "contacts" },
  { value: "70M+", label: "record updates a week" },
  { value: "0", label: "published NL coverage figures" },
];

export const HEAD_TO_HEAD: { attr: string; official: string; amp: string; edge: "official" | "amp" | "even" }[] = [
  { attr: "Who collects it", official: "Government bodies, by law (IND, Belastingdienst, CBS, KvK)", amp: "Crawled public profiles plus undisclosed data vendors", edge: "official" },
  { attr: "Sees international hiring", official: "Yes. IND sponsor status and 30% ruling are the signal itself", amp: "No field for it", edge: "official" },
  { attr: "HQ and NL decision-making", official: "KvK number and registered address", amp: "One primary location flag, method not published", edge: "official" },
  { attr: "Company identifier", official: "KvK number", amp: "LinkedIn URL", edge: "even" },
  { attr: "Coverage", official: "Complete for non-EU sponsors. Misses EU-only hirers", amp: "Wide, but no NL coverage figure is published", edge: "even" },
  { attr: "Freshness", official: "Register: monthly. Statistics: 1–3 years behind", amp: "Daily signals, weekly record updates", edge: "amp" },
  { attr: "Timing signals", official: "None", amp: "Hiring, funding, job changes, website visits", edge: "amp" },
  { attr: "Contacts", official: "None (company level only)", amp: "Emails and phones via waterfall enrichment", edge: "amp" },
  { attr: "Cost", official: "Free, public", amp: "Paid licence (€600+/mo)", edge: "official" },
  { attr: "GDPR", official: "Company data, no personal data", amp: "Legitimate interest, hosted in the US (EU-US DPF)", edge: "official" },
];
