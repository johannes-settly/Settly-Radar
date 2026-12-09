"""Radar scoring rules, v0 (MVP, 30 Nov 2026) and v1 (after the closed-won backtest, research/backtest-closed-won.md).

A candidate is a dict with:
  on_ind (bool), ind_unsure (bool), employees (int|None), hq ("nl"|"foreign"|None),
  reloc (bool: hires roles we relocate for in NL), foreign_entrant (bool), past_deal (bool)
"""

import json
import os
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

V1_ATTEMPT_DAYS = 90
V1_COOLDOWN_DAYS = 90
V0_COOLDOWN_DAYS = 120

HARD_NO = ("icp mismatch", "too small", "product/service fit", "no product/service fit", "requires different market", "value not clear")
REASON_WAIT = [
    (("already have a vendor", "not preferred vendor", "manages in house"), 365, "vendor or in-house, wait a contract year"),
    (("price",), 270, "price, wait 9 months"),
    (("no pain point", "priority postponed", "hiring freeze", "no budget", "went quiet", "no decision", "internal change"), 180, "timing, wait 6 months"),
]
DEFAULT_WAIT = (180, "no reason logged, wait 6 months")
NURTURE, LOST = {"981929342"}, {"3570058", "114116685"}
DISQUALIFIED = {"6346620100"}


def fit_v0(c: dict) -> tuple[int, list[dict]]:
    parts = [{"label": "On the IND sponsor register" if c["on_ind"] else "Not on the IND register", "points": 40 if c["on_ind"] else 0}]
    parts.append(_staff_v0(c.get("employees")))
    hq = c.get("hq")
    if hq is None:
        parts.append({"label": "Head office not checked", "points": 5})
    else:
        parts.append({"label": "Head office in NL" if hq == "nl" else "Head office abroad", "points": 15 if hq == "nl" else 0})
    parts.append({"label": "Hires roles we often relocate for" if c["reloc"] else "No relocatable roles seen", "points": 15 if c["reloc"] else 0})
    if c.get("past_deal"):
        parts.append({"label": "Past deal in HubSpot", "points": 10})
    return min(100, sum(p["points"] for p in parts)), parts


def _staff_v0(emp):
    if emp is None:
        return {"label": "Staff number unknown", "points": 15}
    if emp < 25:
        return {"label": f"{emp} staff, under the 25 floor", "points": 0}
    if emp < 200:
        return {"label": f"{emp} staff", "points": 20}
    if emp < 1000:
        return {"label": f"{emp} staff", "points": 30}
    return {"label": f"{emp:,} staff".replace(",", " "), "points": 25}


def pre_sponsor(c: dict) -> str | None:
    """'verified': not on the IND register and we read NL ads for relocatable roles, or it announced a Dutch base.
    'likely': not on the register, found by the job search but ads not read yet. None otherwise."""
    if c["on_ind"] or c.get("ind_unsure"):
        return None
    if c.get("reloc_read") or c.get("foreign_entrant"):
        return "verified"
    if c["reloc"]:
        return "likely"
    return None


def fit_v1(c: dict) -> tuple[int, list[dict]]:
    ps = pre_sponsor(c)
    if c["on_ind"]:
        parts = [{"label": "Recognised sponsor (IND register)", "points": 30}]
    elif ps == "verified":
        parts = [{"label": "Hires internationally, not a sponsor yet", "points": 40}]
    elif ps == "likely":
        parts = [{"label": "Hiring roles we relocate for, not found on the IND register (check)", "points": 30}]
    elif c.get("ind_unsure"):
        guess = f" as {c['ind_unsure']}" if isinstance(c["ind_unsure"], str) else " under another name"
        parts = [{"label": f"Probably on the IND register{guess}", "points": 30}]
    elif c.get("interns"):
        parts = [{"label": "Runs an international intern programme", "points": 30}]
    else:
        parts = [{"label": "Not on the IND register, no international hiring seen", "points": 0}]
    emp = c.get("employees")
    if emp is None:
        parts.append({"label": "Staff number unknown", "points": 15})
    elif emp < 10:
        parts.append({"label": f"{emp} staff", "points": 5})
    elif emp < 200:
        parts.append({"label": f"{emp} staff", "points": 20})
    elif emp < 1000:
        parts.append({"label": f"{emp} staff", "points": 25})
    else:
        parts.append({"label": f"{emp:,} staff".replace(",", " "), "points": 20})
    hq = c.get("hq")
    if hq == "nl":
        parts.append({"label": "Head office in NL", "points": 15})
    elif hq == "foreign" and (c.get("foreign_entrant") or c["reloc"]):
        parts.append({"label": "Foreign company building a Dutch team", "points": 15})
    elif hq == "foreign":
        parts.append({"label": "Head office abroad, no Dutch team seen", "points": 0})
    else:
        parts.append({"label": "Head office not checked", "points": 5})
    parts.append({"label": "Hires roles we often relocate for" if c["reloc"] else "No relocatable roles seen", "points": 15 if c["reloc"] else 0})
    return min(100, sum(p["points"] for p in parts)), parts


def hiring_strength_v1(reloc: int, employees: int | None, cfg: dict | None = None) -> float:
    c = (cfg or SIGNAL_DEFAULTS)["hiring"]
    s = c["settings"]
    per_role = s["per_role_small"] if employees is not None and employees < s["small_below"] else s["per_role"]
    return round(min(c["strength"], per_role * reloc), 2)


# Signal config: defaults match the hard-coded values before 4 Dec 2026. The dashboard's Signal setup page
# edits signal_types in Supabase; load_signal_config() reads it and falls back to these defaults.
SIGNAL_DEFAULTS = {
    "new_sponsor": {"live": True, "strength": 0.7, "half_life_days": 60, "weekly_cap": 15, "settings": {"max_age_days": 180}},
    "visa_ad": {"live": True, "strength": 1.0, "half_life_days": 45, "weekly_cap": None, "settings": {"keywords": ["visa", "sponsor", "relocat", "30% ruling", "30%-ruling", "30% tax", "kennismigrant", "highly skilled migrant", "work permit"]}},
    "english_ad": {"live": True, "strength": 0.2, "half_life_days": 30, "weekly_cap": None, "settings": {}},
    "hiring": {"live": True, "strength": 0.6, "half_life_days": 30, "weekly_cap": 15, "settings": {"per_role": 0.12, "per_role_small": 0.24, "small_below": 100}},
    "foreign_entrant": {"live": True, "strength": 0.6, "half_life_days": 60, "weekly_cap": 15, "settings": {}},
    "pre_sponsor": {"live": True, "strength": 0.4, "half_life_days": 60, "weekly_cap": 15, "settings": {}},
    "reengage_due": {"live": True, "strength": 0.6, "half_life_days": 120, "weekly_cap": 10, "settings": {}},
    "stalled_deal": {"live": True, "strength": 0.7, "half_life_days": 120, "weekly_cap": 10, "settings": {"idle_days": 60}},
    "no_sponsor": {"live": True, "strength": 0.0, "half_life_days": 45, "weekly_cap": None, "settings": {}},
    "intern_programme": {"live": True, "strength": 0.5, "half_life_days": 60, "weekly_cap": 15, "settings": {}},
}


def signal_weight(sig: dict, today: date) -> float:
    """Window signals count at full strength inside their outreach window and not at all outside it.
    Other signals decay with their half-life from the detection date."""
    if sig.get("window_start") and sig.get("window_end"):
        inside = date.fromisoformat(sig["window_start"]) <= today <= date.fromisoformat(sig["window_end"])
        return round(sig["strength"], 3) if inside else 0
    age = max(0, (today - date.fromisoformat(sig["date"][:10])).days)
    return round(sig["strength"] * 0.5 ** (age / sig["half_life"]), 3)


def _env(root: Path) -> dict:
    env = dict(os.environ)
    f = root / ".env"
    if f.exists():
        for line in f.read_text().splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                env.setdefault(k.strip(), v.strip())
    return env


def load_signal_config(root: Path) -> tuple[dict, str]:
    """Signal settings from Supabase signal_types, merged over SIGNAL_DEFAULTS. Returns (config, where it came from)."""
    cfg = {k: {**v, "settings": dict(v["settings"])} for k, v in SIGNAL_DEFAULTS.items()}
    env = _env(root)
    url, key = env.get("SUPABASE_URL"), env.get("SUPABASE_SECRET_KEY")
    if not url or not key or env.get("RADAR_CONFIG") == "defaults":
        return cfg, "defaults"
    rows = None
    for cols in ("kind,live,strength,half_life_days,settings,weekly_cap", "kind,live,strength,half_life_days,settings", "kind,live,strength,half_life_days"):
        q = urllib.parse.urlencode({"select": cols, "kind": "not.is.null"})
        req = urllib.request.Request(f"{url}/rest/v1/signal_types?{q}", headers={"apikey": key, "Authorization": f"Bearer {key}"})
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                rows = json.loads(r.read())
            break
        except Exception:
            continue
    if rows is None:
        print("Signal config: Supabase not reachable, using defaults")
        return cfg, "defaults"
    for row in rows:
        c = cfg.get(row["kind"])
        if not c:
            continue
        c["live"] = bool(row["live"])
        c["strength"] = float(row["strength"])
        c["half_life_days"] = int(row["half_life_days"])
        c["settings"].update(row.get("settings") or {})
        if "weekly_cap" in row:
            c["weekly_cap"] = row["weekly_cap"]
    return cfg, "supabase"



def fill_list(rows: list[dict], cfg: dict, size: int) -> list[dict]:
    """Take list rows in priority order until the list is full. A row whose strongest signal has reached its weekly
    cap (signal_types.weekly_cap, the same number Duo uses) waits, and the next row takes the slot."""
    on, used = [], {}
    for r in rows:
        if len(on) >= size:
            break
        if r["status"] != "list":
            continue
        kind = r["signals"][0]["kind"] if r["signals"] else None
        cap = cfg.get(kind, {}).get("weekly_cap")
        if cap is not None and used.get(kind, 0) >= cap:
            r["status"], r["reason"] = "wait", f"Weekly cap of {cap} reached for this signal"
            continue
        used[kind] = used.get(kind, 0) + 1
        on.append(r)
    return on


_TUNED: set[int] = set()


def tune(sig: dict, cfg: dict) -> dict | None:
    """Apply the config to one detected signal: drop it if the type is switched off, scale its strength by the
    configured strength relative to the default, and use the configured half-life. Hiring is scaled in
    hiring_strength_v1 instead, because its strength is a cap. Safe to call twice on the same signal."""
    if id(sig) in _TUNED:
        return sig
    c = cfg.get(sig["kind"])
    if c is None:
        return sig
    if not c["live"]:
        return None
    d = SIGNAL_DEFAULTS[sig["kind"]]
    if sig["kind"] != "hiring" and d["strength"] > 0:
        sig["strength"] = round(sig["strength"] * c["strength"] / d["strength"], 3)
    sig["half_life"] = c["half_life_days"]
    _TUNED.add(id(sig))
    return sig


def contact_gate_v1(last: str, today: date, first_email: str = "", last_email: str = "") -> tuple[str, str] | None:
    """An attempt is a sequence of up to 90 days from the first outbound email. Nothing new is added while it runs.
    After it ends (day 90 or the last touch, whichever is later) the company rests for 90 days.
    Without email data, the last logged contact stands in for the end of the attempt."""
    touches = [date.fromisoformat(x[:10]) for x in (last, last_email) if x]
    if not touches:
        return None
    last_touch = max(touches)
    start = date.fromisoformat(first_email) if first_email else None
    if start and last_email and (date.fromisoformat(last_email) - start).days > 120:
        start = None
    if start:
        day = (today - start).days
        if day <= V1_ATTEMPT_DAYS:
            return "attempt", f"Attempt running since {start.isoformat()}, day {day} of {V1_ATTEMPT_DAYS}: keep the sequence going"
        end = max(date.fromordinal(start.toordinal() + V1_ATTEMPT_DAYS), last_touch)
    else:
        if (today - last_touch).days <= 30:
            return "attempt", f"Contacted {last_touch.isoformat()}, attempt still running"
        end = last_touch
    back = date.fromordinal(end.toordinal() + V1_COOLDOWN_DAYS)
    if today < back:
        return "cooldown", f"Attempt ended {end.isoformat()} without a deal, back on {back.isoformat()}"
    return None


def contact_gate_v0(last: str, today: date) -> tuple[str, str] | None:
    if not last:
        return None
    d = date.fromisoformat(last[:10])
    if (today - d).days < V0_COOLDOWN_DAYS:
        back = date.fromordinal(d.toordinal() + V0_COOLDOWN_DAYS)
        return "cooldown", f"Contacted {d.isoformat()}, back on {back.isoformat()}"
    return None


def reengage(deal: dict, today: date, idle_days: int = 60) -> dict | None:
    """Decide whether a company's latest non-won deal is due for a new attempt. Returns None if not."""
    if deal.get("lifecycle") == "customer" or deal["stage_id"] in DISQUALIFIED:
        return None
    reason = (deal.get("reason") or "").lower()
    if any(h in reason for h in HARD_NO):
        return None
    last = deal.get("last_contacted") or ""
    created = date.fromisoformat(deal["created"])
    last_d = date.fromisoformat(last) if last else None
    if deal["stage_id"] not in NURTURE | LOST:
        anchor = max(filter(None, [created, last_d]))
        idle = (today - anchor).days
        if idle < idle_days:
            return None
        return {"kind": "stalled_deal", "label": f"Open deal ({deal['stage']}) with no logged touch for {idle} days",
                "due": date.fromordinal(anchor.toordinal() + idle_days).isoformat(), "strength": 0.7}
    if last_d and (today - last_d).days < V1_ATTEMPT_DAYS:
        return None
    closed = date.fromisoformat(deal["closed"]) if deal.get("closed") and deal["closed"] <= today.isoformat() else None
    anchor = max(filter(None, [closed, last_d, created]))
    wait, why = DEFAULT_WAIT
    for keys, w, text in REASON_WAIT:
        if any(k in reason for k in keys):
            wait, why = w, text
            break
    due = date.fromordinal(anchor.toordinal() + wait)
    if due > today:
        return None
    word = "Nurture" if deal["stage_id"] in NURTURE else "Lost"
    label = f"{word} since {anchor.isoformat()} ({deal.get('reason') or 'no reason logged'}): {why}"
    return {"kind": "reengage_due", "label": label, "due": due.isoformat(), "strength": 0.6}
