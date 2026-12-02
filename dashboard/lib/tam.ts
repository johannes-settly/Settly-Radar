export type FlagKey = "foreign" | "staffing" | "education" | "public" | "holding";

export type Company = {
  kvk: string;
  name: string;
  alt: string;
  form: string;
  group: string;
  groupSize: number;
  flags: FlagKey[];
  sam: boolean;
  hubspot?: HubspotMatch;
  duo?: DuoBase;
};

export type DuoBase = {
  status: "in" | "no_domain" | "customer_or_deal" | "duplicate_domain" | "over_limit";
  domain: string;
  source: "hubspot" | "amplemarket" | "web" | "";
  list: string;
  matchedAs: string;
  size: string;
  industry: string;
  linkedin: string;
};

export type HubspotMatch = { id: string; name: string; stage: string; match: "exact" | "probable" | "domain" };

export type CompaniesPayload = { registerDate: string; hubspotLoaded: boolean; duoDate: string; rows: Company[] };

export const HUBSPOT_RECORD_URL = "https://app.hubspot.com/contacts/6836695/record/0-2/";

export const STAGE_LABEL: Record<string, string> = {
  customer: "Customer",
  opportunity: "Opportunity",
  lead: "Lead",
  subscriber: "Subscriber",
  "": "No stage",
};

export const FLAG_LABEL: Record<FlagKey, string> = {
  foreign: "Foreign legal form",
  staffing: "Staffing",
  education: "Education",
  public: "Public or non-profit",
  holding: "Holding",
};

export const SAM_EXCLUDES: FlagKey[] = ["foreign", "education", "staffing"];

export const FLAG_COLUMN: Record<FlagKey, string> = {
  foreign: "flag_foreign_legal_form",
  staffing: "flag_staffing",
  education: "flag_education",
  public: "flag_public_nonprofit",
  holding: "flag_holding",
};

export const FORM_LABEL: Record<string, string> = {
  BV: "B.V.",
  NV: "N.V.",
  UA: "U.A.",
  CV: "C.V.",
  VOF: "V.O.F.",
  LTD: "Ltd",
  GMBH: "GmbH",
  INC: "Inc",
  LLC: "LLC",
  PLC: "plc",
  CORP: "Corp",
  SA: "S.A.",
  SARL: "S.à r.l.",
  SRL: "S.r.l.",
  STICHTING: "Stichting",
  COOP: "Coöperatie",
};
