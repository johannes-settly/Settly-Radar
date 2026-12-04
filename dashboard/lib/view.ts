import type { RadarPoint } from "@/components/radar-plot";
import { shortName } from "@/lib/format";
import type { Account } from "@/lib/queries";
import type { Group, Status } from "@/lib/types";

export function toPoint(a: Account): RadarPoint {
  return {
    id: a.company.id,
    name: shortName(a.company.name),
    city: a.company.city,
    employees: a.company.employees,
    fit: a.fit,
    timing: Number(a.timing),
    priority: Number(a.priority),
    group: a.group,
    status: a.status,
    fitParts: a.fit_parts,
    signals: a.signals.map((s) => ({ label: s.label, type: s.typeName, grp: s.grp, age: s.age, weight: s.weight })),
  };
}

export type ListItem = {
  id: string;
  rank: number;
  name: string;
  domain: string | null;
  city: string | null;
  industry: string | null;
  employees: number | null;
  lane: "new" | "reengage" | null;
  status: Status;
  fit: number;
  timing: number;
  priority: number;
  owner: string | null;
  suggested: boolean;
  hubspotStage: string | null;
  pushedAt: string | null;
  fitParts: { label: string; points: number }[];
  signals: { label: string; type: string; code: string | null; grp: Group; age: number; weight: number; url: string | null }[];
};

export function toListItem(a: Account, pushedAt: string | null): ListItem {
  return {
    id: a.company.id,
    rank: a.rank ?? 0,
    name: shortName(a.company.name),
    domain: a.company.domain,
    city: a.company.city,
    industry: a.company.industry,
    employees: a.company.employees,
    lane: a.lane,
    status: a.status,
    fit: a.fit,
    timing: Number(a.timing),
    priority: Number(a.priority),
    owner: a.owner,
    suggested: a.owner_source === "round_robin",
    hubspotStage: a.company.hubspot_stage,
    pushedAt,
    fitParts: a.fit_parts,
    signals: a.signals.map((s) => ({ label: s.label, type: s.typeName, code: s.code, grp: s.grp, age: s.age, weight: s.weight, url: s.source_url })),
  };
}
