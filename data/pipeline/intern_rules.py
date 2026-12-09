"""S15 internship signal rules: which ads count, whether they are open to internationals, when the intake is,
and when to reach out. Settings come from signal_types.settings (kind intern_programme), merged over DEFAULT_SETTINGS.
Tests: data/pipeline/test_intern_rules.py
"""

import re
from datetime import date

DEFAULT_SETTINGS = {
    "keywords": ["intern", "interns", "internship", "internships", "stage", "stagiair", "stagiaire", "afstudeerstage", "meewerkstage",
                 "werkstudent", "working student", "graduate programme", "graduate program", "trainee", "traineeship", "summer analyst"],
    "exclude_titles": ["mbo", "bbl", "bol", "stage manager", "stage technician", "stagehand"],
    "exclude_text": ["dutch university", "dutch educational institution", "dutch higher education", "nederlandse onderwijsinstelling",
                     "ingeschreven bij een nederlandse", "fluent dutch", "fluent in dutch", "dutch is required", "dutch is a must",
                     "native dutch", "vloeiend nederlands", "moedertaalniveau", "must speak dutch", "dutch speaking", "dutch-speaking",
                     "dutch native", "native-level dutch", "nederlandstalig"],
    "require_english": True,
    "min_openings": 2,
    "intakes": [2, 6, 9],
    "lead_months_open": 7,
    "lead_months_close": 2,
    "fair_intake_month": 9,
}

NL_PLACES = ("netherlands", "nederland", "amsterdam", "rotterdam", "den haag", "the hague", "'s-gravenhage", "utrecht", "eindhoven",
             "groningen", "leiden", "delft", "tilburg", "breda", "nijmegen", "arnhem", "enschede", "maastricht", "haarlem",
             "amersfoort", "zwolle", "almere", "hilversum", "schiphol", "hoofddorp", "amstelveen", "zaandam", "veldhoven",
             "den bosch", "'s-hertogenbosch", "wageningen", "leeuwarden", "apeldoorn", "dordrecht", "zoetermeer", "rijswijk",
             "capelle aan den ijssel", "diemen", "noordwijk", "venlo", "helmond", "deventer", "alkmaar", "heerlen", "sittard")

MONTHS = {"january": 1, "januari": 1, "jan": 1, "february": 2, "februari": 2, "feb": 2, "march": 3, "maart": 3, "mar": 3, "mrt": 3,
          "april": 4, "apr": 4, "may": 5, "mei": 5, "june": 6, "juni": 6, "jun": 6, "july": 7, "juli": 7, "jul": 7,
          "august": 8, "augustus": 8, "aug": 8, "september": 9, "sept": 9, "sep": 9, "october": 10, "oktober": 10, "oct": 10, "okt": 10,
          "november": 11, "nov": 11, "december": 12, "dec": 12}
SEASONS = {"summer": 6, "zomer": 6, "zomerstage": 6, "autumn": 9, "najaar": 9, "spring": 2, "voorjaar": 2}
START_WORDS = r"(?:start\w*|begin\w*|per|from|as of|intake|vanaf|available|commenc\w*)"
_MONTH_ALT = "|".join(sorted(MONTHS, key=len, reverse=True))
EXPLICIT = re.compile(START_WORDS + r"[^.\n]{0,30}?\b(?:(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?)?(" + _MONTH_ALT + r")\b\.?(?:\s+(?:\d{1,2},?\s+)?(20\d\d))?", re.I)
SEASON = re.compile(r"\b(summer|zomer|zomerstage|autumn|najaar|spring|voorjaar|fall(?=\s+(?:intake|semester|internship|20\d\d)))\b([^.\n]{0,25}?\b(20\d\d))?", re.I)

EN = {"the", "and", "you", "with", "our", "will", "to", "of", "for", "are", "is", "your", "in", "team", "work", "this"}
NL = {"de", "het", "een", "en", "je", "jij", "wij", "van", "voor", "met", "ons", "onze", "bent", "zijn", "wordt", "jouw", "bij", "naar"}


def settings(cfg_settings: dict | None) -> dict:
    s = {**DEFAULT_SETTINGS, **(cfg_settings or {})}
    s["intakes"] = sorted({int(m) for m in s["intakes"] if 1 <= int(m) <= 12}) or DEFAULT_SETTINGS["intakes"]
    for k in ("min_openings", "lead_months_open", "lead_months_close", "fair_intake_month"):
        s[k] = int(s[k])
    return s


def _phrase(p: str) -> re.Pattern:
    return re.compile(r"\b" + re.escape(p.lower()).replace(r"\ ", r"\s+") + r"\b", re.I)


def is_intern_title(title: str, s: dict) -> bool:
    t = (title or "").lower()
    if any(_phrase(x).search(t) for x in s["exclude_titles"]):
        return False
    return any(_phrase(k).search(t) for k in s["keywords"])


def is_nl(location: str) -> bool:
    loc = (location or "").lower()
    if not loc or "new amsterdam" in loc:
        return False
    return any(p in loc for p in NL_PLACES) or bool(re.search(r"(^|[\s,(-])nl($|[\s,)])", loc))


def is_international(text: str, s: dict) -> bool:
    t = (text or "").lower()
    if any(_phrase(x).search(t) for x in s["exclude_text"]):
        return False
    if not s.get("require_english", True):
        return True
    words = re.findall(r"[a-zà-ÿ']+", t)
    en = sum(1 for w in words if w in EN)
    nl = sum(1 for w in words if w in NL)
    return en + nl == 0 or en > nl


def add_months(d: date, n: int) -> date:
    y, m = divmod(d.month - 1 + n, 12)
    y += d.year
    m += 1
    last = [31, 29 if y % 4 == 0 and (y % 100 or y % 400 == 0) else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1]
    return date(y, m, min(d.day, last))


def _first_future(month: int, year: str | None, today: date) -> date | None:
    if year:
        d = date(int(year), month, 1)
        return d if d > today else None
    d = date(today.year, month, 1)
    return d if d > today else date(today.year + 1, month, 1)


def parse_intake(text: str, today: date) -> date | None:
    """Earliest future start date named in the ad: an explicit month after a start word, else a season."""
    t = text or ""
    found = [d for m in EXPLICIT.finditer(t) if (d := _first_future(MONTHS[m.group(2).lower()], m.group(3), today))]
    if found:
        return min(found)
    found = [d for m in SEASON.finditer(t) if (d := _first_future(SEASONS.get(m.group(1).lower(), 9), m.group(3), today))]
    return min(found) if found else None


def next_intake(months: list[int], today: date, close_months: int) -> date:
    """First intake (1st of an intake month) that is still at least close_months away."""
    threshold = add_months(today, close_months)
    options = [date(y, m, 1) for y in (today.year, today.year + 1, today.year + 2) for m in months]
    return min(d for d in options if d >= threshold)


def window(intake: date, open_months: int, close_months: int) -> tuple[date, date]:
    return add_months(intake, -open_months), add_months(intake, -close_months)
