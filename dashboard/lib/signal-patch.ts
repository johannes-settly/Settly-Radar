import { SETTING_FIELDS, SIGNAL_TYPES } from "./signal-types.ts";

export type SignalPatch = {
  live?: boolean;
  strength?: number;
  half_life_days?: number;
  weekly_cap?: number | null;
  settings?: Record<string, unknown>;
};

export function checkPatch(code: string, patch: SignalPatch): string | Record<string, unknown> {
  const type = SIGNAL_TYPES.find((s) => s.code === code);
  if (!type) return "Unknown signal.";
  if (!type.kind) return "This signal has no detector yet, so there is nothing to configure.";
  const out: Record<string, unknown> = {};
  if (patch.live !== undefined) out.live = Boolean(patch.live);
  if (patch.strength !== undefined) {
    if (!Number.isFinite(patch.strength) || patch.strength < 0 || patch.strength > 1) return "Strength must be between 0 and 1.";
    out.strength = Math.round(patch.strength * 100) / 100;
  }
  if (patch.half_life_days !== undefined) {
    if (!Number.isInteger(patch.half_life_days) || patch.half_life_days < 1 || patch.half_life_days > 730) return "Half-life must be a whole number of days between 1 and 730.";
    out.half_life_days = patch.half_life_days;
  }
  if (patch.weekly_cap !== undefined) {
    if (patch.weekly_cap !== null && (!Number.isInteger(patch.weekly_cap) || patch.weekly_cap < 0 || patch.weekly_cap > 200)) return "Weekly cap must be a whole number between 0 and 200, or empty for no cap.";
    out.weekly_cap = patch.weekly_cap;
  }
  if (patch.settings !== undefined) {
    const fields = SETTING_FIELDS[type.kind] ?? [];
    const settings: Record<string, unknown> = {};
    for (const f of fields) {
      const v = patch.settings[f.key];
      if (v === undefined) continue;
      if (f.type === "number") {
        const n = Number(v);
        if (!Number.isFinite(n) || (f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) return `${f.label} must be between ${f.min} and ${f.max}.`;
        settings[f.key] = n;
      } else {
        const list = (Array.isArray(v) ? v : String(v).split("\n")).map((x) => String(x).trim().toLowerCase()).filter(Boolean);
        if (!list.length) return `${f.label} needs at least one entry.`;
        if (list.length > 50) return `${f.label} takes at most 50 entries.`;
        settings[f.key] = [...new Set(list)];
      }
    }
    out.settings = settings;
  }
  return out;
}

