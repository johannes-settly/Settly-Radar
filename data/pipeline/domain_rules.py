"""Shared website matching for name-only companies (12_find_domains.py, 14_intern_ads.py)."""

import re

GENERIC = {"holding", "holdings", "nederland", "netherlands", "europe", "european", "international", "group", "groep",
           "services", "service", "solutions", "systems", "the", "and", "van", "der", "den", "het", "stichting",
           "center", "centre", "distribution", "partners", "company", "management", "consulting", "technology",
           "technologies", "trading", "handelsonderneming", "associates", "finance", "development", "global", "benelux",
           "holland", "dutch", "amsterdam", "rotterdam", "operations", "software", "engineering", "industries", "bv", "nv"}
DIRECTORY = ("linkedin.", "kvk.nl", "drimble", "opencorporates", "companyinfo", "oozo", "bedrijvenregister", "facebook.",
             "indeed.", "glassdoor", "wikipedia", "dnb.", "zoominfo", "crunchbase", "openkvk", "bizzy", "cylex",
             "telefoonboek", "graydon", "northdata", "ind.nl", "indsponsors", "samatalent", "creditsafe", "scribd",
             "trustpilot", "bloomberg", "fluxforward", "instagram", "youtube", "werkzoeken", "volza", "rapidlei",
             "twitter.", "x.com", "github.", "medium.com", "wordpress.com", "blogspot.", "google.", "apple.com",
             "amazon.", "pitchbook", "owler", "rocketreach", "apollo.io", "signalhire", "lusha", "tracxn", "dealroom",
             "mapquest", "yelp", "goudengids", "detelefoongids", "bedrijfsdatanl", "allebedrijvenin", "bedrijvenpagina",
             "werkenbij", "nationalevacaturebank", "jobbird", "monsterboard", "careers.", "jobs.")
FAR_TLD = (".us", ".tw", ".cn", ".jp", ".au", ".in", ".br", ".ca", ".za", ".kr", ".hk", ".sg", ".mx", ".ru", ".ua")
TWO_PART = {"co.uk", "com.au", "co.za", "com.br", "co.jp", "com.tw", "com.cn", "co.in", "com.sg", "com.hk"}


def core(name: str) -> str:
    n = re.sub(r"\(.*?\)", " ", name)
    n = re.sub(r"[\s,]+(b\.?\s?v\.?|n\.?\s?v\.?)\.?\s*$", "", n, flags=re.I)
    return re.sub(r"\s+", " ", n).strip(" ,.\"'")


def words(name: str) -> list[str]:
    return [t for t in re.findall(r"[a-z0-9]+", core(name).lower()) if len(t) >= 3 and t not in GENERIC]


def registrable(host: str) -> str:
    parts = host.lower().split(".")
    if len(parts) >= 3 and ".".join(parts[-2:]) in TWO_PART:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def host_of(url: str) -> str:
    return re.sub(r"^www\.", "", re.sub(r"^https?://", "", (url or "").lower()).split("/")[0].split(":")[0])


def pick(hosts: list[str], ws: list[str]) -> str | None:
    for h in hosts:
        if any(d in h for d in DIRECTORY) or h.endswith(FAR_TLD) or re.search(r"\.(edu|gov|ac\.[a-z]+)$", h):
            continue
        dom = registrable(h)
        label = dom.split(".")[0].replace("-", "")
        if any(w in label for w in ws):
            return dom
    return None


ADDONS = {"group", "global", "nl", "eu", "hq", "lab", "labs", "tech", "technologies", "technology", "international",
          "systems", "solutions", "company", "co", "the", "official", "home", "corp", "bv", "nv"}


def spelled_from(label: str, name: str) -> bool:
    """Domain label made only of the name's own words (plus add-ons like 'group'), using at least one distinctive word.
    A long first word may carry a short ending (hikrobot -> hikrobotics)."""
    toks = set(re.findall(r"[a-z0-9]+", core(name).lower()))
    dist = set(words(name))
    n = len(label)
    reach: list[bool | None] = [None] * (n + 1)
    reach[0] = False
    for i in range(1, n + 1):
        for j in range(i):
            part = label[j:i]
            if reach[j] is not None and (part in toks or part in ADDONS):
                reach[i] = bool(reach[i]) or reach[j] or part in dist
    if not reach[n]:
        reach[n] = any(label[:j] in dist and j >= 6 and n - j <= 3 for j in range(n))
    return bool(reach[n])


def pick_strict(hosts: list[str], name: str) -> str | None:
    for h in hosts:
        if any(d in h for d in DIRECTORY) or h.endswith(FAR_TLD) or re.search(r"\.(edu|gov|ac\.[a-z]+)$", h):
            continue
        dom = registrable(h)
        if spelled_from(dom.split(".")[0].replace("-", ""), name):
            return dom
    return None
